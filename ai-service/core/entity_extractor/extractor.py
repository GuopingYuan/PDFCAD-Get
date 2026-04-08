"""
桥梁实体识别引擎（核心模块）

从 OCR 文字中提取桥梁工程参数：
- 桩径、桩长、根数
- 墩高、跨径
- 混凝土强度等级
- 标高值
- 尺寸参数
"""
import re
from dataclasses import dataclass, field
from typing import Optional
from loguru import logger


@dataclass
class ExtractedEntity:
    """提取的实体"""
    entity_type: str       # pile_diameter, pier_height, span_length, elevation, etc.
    entity_name: str       # 标准化名称，如 "3#墩"
    value: float
    unit: str
    raw_text: str
    confidence: float = 1.0
    bbox: Optional[dict] = None
    source_page: Optional[int] = None


# ===== 实体识别规则库 =====
# 增强版本：支持更多变体和容错性更强的规则

# (pattern, entity_type, unit, value_group)
ENTITY_PATTERNS: dict[str, list[tuple]] = {
    "pile_diameter": [
        # 标准格式
        (r"桩径[：:=＝]\s*[ΦφΦ]?\s*(\d+\.?\d*)\s*(m|mm|cm)?", "pile_diameter", None, 1),
        (r"[ΦφΦ](\d+)(?:\s*(?:mm|毫米))?(?:\s*(?:钻孔|灌注))?", "pile_diameter", "mm", 1),
        # 变体
        (r"(?:钻孔)?灌注(?:桩)?[直径径]?\s*[ΦφΦ]?\s*(\d+\.?\d*)\s*(mm|m)?", "pile_diameter", None, 1),
        (r"直径[为是]?\s*[ΦφΦ]?\s*(\d+\.?\d*)\s*(m|mm)?", "pile_diameter", None, 1),
        (r"(?:桩)?径\s*[：:=＝]?\s*[ΦφΦ]?\s*(\d+\.?\d*)\s*(m|mm)?", "pile_diameter", None, 1),
        (r"[Φφ]?\s*(\d+)\s*(?:mm|毫米)", "pile_diameter", "mm", 1),
    ],
    "pile_length": [
        # 标准格式
        (r"(?:有效)?桩长[：:=＝≈约]\s*(\d+\.?\d*)\s*(m|米)", "pile_length", "m", 1),
        (r"入土深度[≥≤>]?\s*(\d+\.?\d*)\s*m", "pile_length", "m", 1),
        # 变体
        (r"长度\s*[：:=＝]\s*(\d+\.?\d*)\s*m", "pile_length", "m", 1),
        (r"(?:埋)?深\s*(\d+\.?\d*)\s*m", "pile_length", "m", 1),
    ],
    "pile_count": [
        # 标准格式
        (r"(?:桩)?数[：:=＝]\s*(\d+)\s*(?:根)?", "pile_count", "根", 1),
        (r"共\s*(\d+)\s*根(?:钻孔)?灌注桩", "pile_count", "根", 1),
        (r"(\d+)\s*根\s*(?:钻孔)?灌注(?:桩)?", "pile_count", "根", 1),
        # 变体
        (r"每(?:柱)?(\d+)\s*根(?:桩)?", "pile_count", "根", 1),
    ],
    "pier_height": [
        # 标准格式
        (r"墩高[：:=＝]\s*(\d+\.?\d*)\s*(m|米)", "pier_height", "m", 1),
        (r"(?:\d+)[#号号]\s*墩.*?高[度]?\s*[：:=＝]?\s*(\d+\.?\d*)", "pier_height", "m", 1),
        # 变体
        (r"桥墩高[度]?\s*(\d+\.?\d*)\s*m", "pier_height", "m", 1),
        (r"柱高\s*(\d+\.?\d*)\s*m", "pier_height", "m", 1),
    ],
    "span_length": [
        # 标准格式
        (r"跨径[：:=＝]\s*(\d+\.?\d*)\s*(m|米)", "span_length", "m", 1),
        (r"计算跨径\s*(\d+\.?\d*)\s*m", "span_length", "m", 1),
        (r"(\d+)×(\d+\.?\d*)\s*m", "span_count_length", "m", 2),
        # 变体
        (r"主跨\s*(\d+\.?\d*)\s*m", "span_length", "m", 1),
        (r"中跨\s*(\d+\.?\d*)\s*m", "span_length", "m", 1),
    ],
    "total_length": [
        # 标准格式
        (r"(?:全)?桥长[度]?\s*[：:=＝]?\s*(\d+\.?\d*)\s*m", "total_length", "m", 1),
        (r"全长[：:=＝]\s*(\d+\.?\d*)\s*(m|米)", "total_length", "m", 1),
        # 变体
        (r"桥(?:梁)?总长\s*(\d+\.?\d*)\s*m", "total_length", "m", 1),
    ],
    "concrete_grade": [
        # 标准格式
        (r"[Cc](\d{2})\s*混凝土", "concrete_grade", None, 1),
        (r"混凝土[：:=＝]\s*[Cc](\d{2})", "concrete_grade", None, 1),
        (r"强度等级\s*[Cc](\d{2})", "concrete_grade", None, 1),
        (r"采用\s*[Cc](\d{2})", "concrete_grade", None, 1),
        # 大小写都支持
        (r"C(\d{2})\s*(?:混凝土|等级)?", "concrete_grade", None, 1),
    ],
    "elevation": [
        # 标准格式（支持不同的小数位数）
        (r"桥面(?:中心)?标高[：:=＝]\s*([+-]?\d+(?:\.\d+)?)\s*(m|米)?", "deck_elevation", "m", 1),
        (r"墩顶标高[：:=＝]\s*([+-]?\d+(?:\.\d+)?)", "pier_top_elevation", "m", 1),
        (r"基础底(?:面)?标高[：:=＝]\s*([+-]?\d+(?:\.\d+)?)", "foundation_bottom_elevation", "m", 1),
        (r"桩顶标高[：:=＝]\s*([+-]?\d+(?:\.\d+)?)", "pile_top_elevation", "m", 1),
        (r"设计(?:高程|标高)[：:=＝]\s*([+-]?\d+(?:\.\d+)?)", "design_elevation", "m", 1),
        # 变体：标高可能没有单位
        (r"(?:标高|高程)\s*[：:=＝]\s*([+-]?\d+(?:\.\d+)?)", "deck_elevation", "m", 1),
    ],
    "cap_dimensions": [
        # 标准格式
        (r"承台.*?(\d+\.?\d*)\s*[×xX]\s*(\d+\.?\d*)\s*[×xX]\s*(\d+\.?\d*)", "cap_lwh", "m", 1),
        (r"基础.*?(\d+\.?\d*)\s*[×xX]\s*(\d+\.?\d*)", "cap_dimensions", "m", 1),
    ],
    "beam_height": [
        # 标准格式
        (r"梁高[：:=＝]\s*(\d+\.?\d*)\s*(m|mm|cm)?", "beam_height", None, 1),
        (r"建筑高[度]?\s*(\d+\.?\d*)\s*m", "building_height", "m", 1),
        # 变体
        (r"主梁高\s*(\d+\.?\d*)\s*m", "beam_height", "m", 1),
        (r"桥梁高[度]?\s*(\d+\.?\d*)\s*m", "beam_height", "m", 1),
    ],
    "bridge_width": [
        # 标准格式
        (r"桥(?:面)?宽[度]?\s*[：:=＝]?\s*(\d+\.?\d*)\s*(m|米)", "bridge_width", "m", 1),
        (r"路面宽\s*(\d+\.?\d*)\s*m", "bridge_width", "m", 1),
        # 变体
        (r"宽[度]?\s*[：:=＝]?\s*(\d+\.?\d*)\s*m", "bridge_width", "m", 1),
        (r"(?:全)?宽\s*(\d+\.?\d*)\s*m", "bridge_width", "m", 1),
    ],
}

# 构件编号规范化规则
NAMING_PATTERNS = [
    (r"第?(\d+)[号#＃]\s*墩", lambda m: f"{m.group(1)}#墩"),
    (r"(\d+)[号#]\s*桥墩", lambda m: f"{m.group(1)}#墩"),
    (r"P-?(\d+)\s*墩", lambda m: f"{m.group(1)}#墩"),
    (r"左?(?:侧)?桥台|0[号#]台", lambda m: "左岸桥台"),
    (r"右?(?:侧)?桥台|终?点桥台", lambda m: "右岸桥台"),
    (r"第?(\d+)\s*跨", lambda m: f"第{m.group(1)}跨"),
]


class EntityExtractor:
    """
    桥梁实体识别引擎（核心模块，可被其他项目复用）
    
    从工程图纸的 OCR 文字中提取结构化参数。
    """

    def extract(
        self, text: str, page_number: Optional[int] = None
    ) -> list[ExtractedEntity]:
        """
        从文字中提取桥梁实体
        
        Args:
            text: 页面文字（OCR 结果或矢量提取结果）
            page_number: 页码
            
        Returns:
            提取到的实体列表
        """
        entities = []

        for entity_type_group, patterns in ENTITY_PATTERNS.items():
            for pattern, etype, default_unit, value_group in patterns:
                for match in re.finditer(pattern, text, re.IGNORECASE):
                    try:
                        value_str = match.group(value_group)
                        value = float(value_str)

                        # 确定单位
                        unit = default_unit
                        try:
                            unit_match = match.group(value_group + 1)
                            if unit_match:
                                unit = unit_match.lower()
                        except IndexError:
                            pass

                        # 单位统一转换
                        value, unit = self._normalize_unit(value, unit, etype)

                        # 识别构件名称（从上下文推断）
                        entity_name = self._extract_entity_name(text, match.start(), etype)

                        entity = ExtractedEntity(
                            entity_type=etype,
                            entity_name=entity_name,
                            value=value,
                            unit=unit or "",
                            raw_text=match.group(0),
                            confidence=0.9,  # 规则提取置信度较高
                            source_page=page_number,
                        )
                        entities.append(entity)

                    except (ValueError, IndexError) as e:
                        logger.debug(f"实体提取解析错误: {e}, pattern={pattern}")
                        continue

        # 去重（同一页面同类型同值的实体只保留一个）
        entities = self._deduplicate(entities)

        logger.debug(f"页面 {page_number} 提取到 {len(entities)} 个实体")
        return entities

    def _normalize_unit(
        self, value: float, unit: Optional[str], entity_type: str
    ) -> tuple[float, str]:
        """单位统一转换，统一到 m 或标准单位"""
        if unit is None:
            # 根据实体类型推断单位
            if entity_type == "pile_diameter":
                # 桩径如果 > 10 通常是 mm
                unit = "mm" if value > 10 else "m"
            elif entity_type == "concrete_grade":
                return value, "等级"
            else:
                unit = "m"

        unit = unit.strip().lower()

        if unit == "mm":
            if entity_type in ("pile_diameter", "beam_height") and value > 10:
                return value / 1000, "m"  # mm 转 m
        elif unit in ("cm",):
            return value / 100, "m"
        elif unit in ("米",):
            return value, "m"

        return value, unit

    def _extract_entity_name(
        self, text: str, pos: int, entity_type: str
    ) -> str:
        """从匹配位置的上下文推断构件名称"""
        # 取匹配前后各 50 字符的上下文
        context = text[max(0, pos - 50): pos + 50]

        for pattern, normalizer in NAMING_PATTERNS:
            m = re.search(pattern, context)
            if m:
                return normalizer(m)

        # 无法识别，返回实体类型
        return entity_type

    def _deduplicate(self, entities: list[ExtractedEntity]) -> list[ExtractedEntity]:
        """去重：同类型+同名称+相近值的实体保留置信度最高的"""
        seen = {}
        for entity in entities:
            key = (entity.entity_type, entity.entity_name, round(entity.value, 2))
            if key not in seen or entity.confidence > seen[key].confidence:
                seen[key] = entity
        return list(seen.values())
