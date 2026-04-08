"""
LLM 辅助模块 - 大模型辅助 OCR 和实体提取

当 OCR 置信度低时，调用通义千问-VL 多模态大模型进行辅助识别。
支持的大模型：
  - 通义千问-VL（qwen-vl-max）：图像理解
  - 通义千问文字版（qwen-max）：文本分析与实体规范化
  - 兼容 OpenAI API 格式的其他大模型

设计原则：
  - 此模块为独立类，不依赖 Web 框架，可被其他系统复用
  - 支持降级：大模型调用失败时返回原始结果
  - 异步批量调用以提高效率
"""

import base64
import json
import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)


@dataclass
class LlmAnalysisResult:
    """大模型分析结果"""
    raw_text: str                       # 提取的文本
    entities: list[dict] = field(default_factory=list)   # 实体列表
    confidence: float = 0.0             # 综合置信度
    model_used: str = ""                # 使用的模型名称
    tokens_used: int = 0                # 消耗的 Token 数
    error: Optional[str] = None         # 错误信息（None 表示成功）


class LlmAssistant:
    """
    大模型辅助模块

    用法：
        assistant = LlmAssistant(api_key="your-key", model="qwen-vl-max")
        result = assistant.analyze_image(image_path="/tmp/page.png",
                                         hint="这是一份桥梁设计图纸，请提取所有尺寸和标注")
    """

    # 桥梁工程专用提示词
    BRIDGE_SYSTEM_PROMPT = """你是一名专业的公路桥梁工程图纸识别专家。
请仔细分析图纸内容，提取以下信息（如存在）：
1. 几何尺寸：桩径、桩长、墩高、跨径、总长、梁高、桥宽等
2. 标高信息：桥面标高、墩顶标高、地面标高等
3. 材料信息：混凝土强度等级（C25/C30/C35等）、钢筋规格
4. 数量信息：桩基根数、墩柱数量、预制梁片数等
5. 构件编号：如"1#墩"、"2-5#桩"等

输出格式：JSON
{
    "entities": [
        {
            "type": "实体类型",  // pile_diameter/pile_length/span_length/pier_height/
                                  // total_length/concrete_grade/elevation/pile_cap_size/
                                  // beam_height/bridge_width/pile_count/beam_count 等
            "name": "构件名称",   // 如 "1#墩" 或 null
            "value": "数值或文字",
            "unit": "单位",
            "confidence": 0.95,  // 0~1 之间的置信度
            "source": "原文片段"
        }
    ],
    "raw_text": "图纸中的完整文字内容",
    "notes": "特殊说明或无法识别的内容"
}"""

    def __init__(
        self,
        api_key: str = "",
        model: str = "qwen-vl-max",
        base_url: str = "https://dashscope.aliyuncs.com/compatible-mode/v1",
        timeout: int = 60,
        max_retries: int = 2,
    ):
        self.api_key = api_key
        self.model = model
        self.base_url = base_url
        self.timeout = timeout
        self.max_retries = max_retries
        self._client = None

        if not api_key:
            logger.warning("LlmAssistant: No API key provided, will operate in mock mode")

    def _get_client(self):
        """懒加载 OpenAI 兼容客户端"""
        if self._client is None and self.api_key:
            try:
                from openai import OpenAI
                self._client = OpenAI(
                    api_key=self.api_key,
                    base_url=self.base_url,
                    timeout=self.timeout,
                )
            except ImportError:
                logger.error("openai package not installed. Run: pip install openai")
        return self._client

    def analyze_image(
        self,
        image_path: str,
        hint: str = "",
        low_confidence_regions: list[dict] | None = None,
    ) -> LlmAnalysisResult:
        """
        分析图纸图像，提取文字和实体

        Args:
            image_path: 图像文件路径（PNG/JPG）
            hint: 额外的提示信息
            low_confidence_regions: 低置信度区域列表，格式 [{"bbox": [x1,y1,x2,y2], "text": "..."}]

        Returns:
            LlmAnalysisResult
        """
        client = self._get_client()

        if client is None:
            return self._mock_result(image_path)

        # 读取并编码图像
        try:
            image_b64 = self._encode_image(image_path)
        except Exception as e:
            return LlmAnalysisResult(
                raw_text="", confidence=0.0,
                error=f"图像读取失败: {str(e)}"
            )

        # 构建消息
        user_content = [
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"}},
            {"type": "text", "text": self._build_prompt(hint, low_confidence_regions)},
        ]

        for attempt in range(self.max_retries + 1):
            try:
                response = client.chat.completions.create(
                    model=self.model,
                    messages=[
                        {"role": "system", "content": self.BRIDGE_SYSTEM_PROMPT},
                        {"role": "user", "content": user_content},
                    ],
                    temperature=0.1,  # 低温度保证稳定输出
                    max_tokens=2000,
                )

                content = response.choices[0].message.content
                tokens = response.usage.total_tokens if response.usage else 0
                return self._parse_response(content, tokens)

            except Exception as e:
                logger.warning(f"LLM call attempt {attempt + 1} failed: {e}")
                if attempt >= self.max_retries:
                    return LlmAnalysisResult(
                        raw_text="", confidence=0.0,
                        model_used=self.model,
                        error=str(e)
                    )

        return LlmAnalysisResult(raw_text="", confidence=0.0, error="Max retries exceeded")

    def analyze_text(self, text: str, context: str = "") -> LlmAnalysisResult:
        """
        纯文本分析，用于实体规范化和数值校验

        Args:
            text: 待分析的文本
            context: 上下文信息

        Returns:
            LlmAnalysisResult
        """
        client = self._get_client()
        if client is None:
            return LlmAnalysisResult(raw_text=text, confidence=0.6, model_used="mock")

        prompt = f"""请从以下桥梁图纸文字中提取实体参数：

文字内容：
{text}

{f'上下文：{context}' if context else ''}

请按 JSON 格式返回 entities 列表，格式与系统提示词一致。"""

        try:
            response = client.chat.completions.create(
                model="qwen-max",   # 文本分析用纯文字模型
                messages=[
                    {"role": "system", "content": self.BRIDGE_SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.1,
                max_tokens=1500,
            )
            content = response.choices[0].message.content
            tokens = response.usage.total_tokens if response.usage else 0
            return self._parse_response(content, tokens)
        except Exception as e:
            logger.error(f"Text analysis failed: {e}")
            return LlmAnalysisResult(raw_text=text, confidence=0.0, error=str(e))

    def verify_conflict(
        self,
        rule_id: str,
        description: str,
        entities: list[dict],
        context: str = "",
    ) -> dict:
        """
        使用大模型辅助验证冲突是否为真实冲突（减少误报）

        Returns:
            {"is_real_conflict": bool, "confidence": float, "explanation": str}
        """
        client = self._get_client()
        if client is None:
            return {"is_real_conflict": True, "confidence": 0.5, "explanation": "mock mode"}

        prompt = f"""请判断以下桥梁图纸冲突是否为真实冲突：

规则ID: {rule_id}
冲突描述: {description}
相关实体: {json.dumps(entities, ensure_ascii=False, indent=2)}
{f'额外上下文: {context}' if context else ''}

请从专业工程角度判断这是否是真实的设计错误或信息不一致。
输出 JSON：
{{
    "is_real_conflict": true/false,
    "confidence": 0.0~1.0,
    "explanation": "简要解释"
}}"""

        try:
            response = client.chat.completions.create(
                model="qwen-max",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.1,
                max_tokens=500,
            )
            content = response.choices[0].message.content
            # 提取 JSON
            result = self._extract_json(content)
            return result if result else {"is_real_conflict": True, "confidence": 0.5,
                                          "explanation": "解析失败"}
        except Exception as e:
            logger.error(f"Conflict verification failed: {e}")
            return {"is_real_conflict": True, "confidence": 0.5, "explanation": str(e)}

    # ==================== 私有方法 ====================

    def _encode_image(self, image_path: str) -> str:
        """将图像编码为 base64"""
        path = Path(image_path)
        if not path.exists():
            raise FileNotFoundError(f"Image not found: {image_path}")

        with open(path, "rb") as f:
            return base64.b64encode(f.read()).decode("utf-8")

    def _build_prompt(self, hint: str, low_confidence_regions: list | None) -> str:
        """构建用户提示词"""
        parts = ["请分析这张桥梁工程图纸，提取所有工程参数。"]
        if hint:
            parts.append(f"提示：{hint}")
        if low_confidence_regions:
            regions_text = "; ".join(
                [f"区域{i+1}: '{r.get('text', '')}'" for i, r in enumerate(low_confidence_regions[:5])]
            )
            parts.append(f"以下文字 OCR 置信度较低，请重点识别：{regions_text}")
        parts.append("请按 JSON 格式输出。")
        return "\n".join(parts)

    def _parse_response(self, content: str, tokens: int) -> LlmAnalysisResult:
        """解析大模型响应"""
        data = self._extract_json(content)
        if data:
            entities = data.get("entities", [])
            raw_text = data.get("raw_text", "")
            # 计算平均置信度
            if entities:
                avg_conf = sum(e.get("confidence", 0.8) for e in entities) / len(entities)
            else:
                avg_conf = 0.7
            return LlmAnalysisResult(
                raw_text=raw_text,
                entities=entities,
                confidence=avg_conf,
                model_used=self.model,
                tokens_used=tokens,
            )
        else:
            # 无法解析 JSON，返回原始文本
            return LlmAnalysisResult(
                raw_text=content,
                confidence=0.5,
                model_used=self.model,
                tokens_used=tokens,
                error="JSON parse failed"
            )

    def _extract_json(self, text: str) -> dict | None:
        """从文本中提取 JSON 内容"""
        # 尝试直接解析
        text = text.strip()
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass

        # 尝试提取 ```json ... ``` 块
        import re
        json_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
        if json_match:
            try:
                return json.loads(json_match.group(1))
            except json.JSONDecodeError:
                pass

        # 尝试提取第一个 { } 块
        brace_match = re.search(r"\{.*\}", text, re.DOTALL)
        if brace_match:
            try:
                return json.loads(brace_match.group(0))
            except json.JSONDecodeError:
                pass

        return None

    def _mock_result(self, image_path: str) -> LlmAnalysisResult:
        """Mock 模式返回（无 API Key 时使用）"""
        logger.info(f"LlmAssistant mock mode for: {image_path}")
        return LlmAnalysisResult(
            raw_text="[Mock] 大模型未配置，返回模拟数据",
            entities=[],
            confidence=0.0,
            model_used="mock",
            error="No API key configured"
        )
