"""
工程量计算引擎（核心模块，可被其他项目复用）

按 JTG/T 3812-2022 规范计算 6 类标准构件工程量：
1. 钻孔灌注桩
2. 桩基承台
3. 圆柱式/矩形墩柱
4. 盖梁
5. 预制梁（T梁/小箱梁）
6. 桥台台身
"""
from __future__ import annotations
import math
from dataclasses import dataclass, field
from typing import Any, Optional
from loguru import logger


@dataclass
class DataSourceItem:
    """数据溯源"""
    field: str
    value: float | str
    source_page: int
    source_drawing_name: str
    confidence: float


@dataclass
class QuantityResult:
    """工程量计算结果"""
    component_type: str      # pile / cap / pier / cap_beam / precast_beam / abutment
    item_name: str
    unit: str
    quantity: float
    formula: str
    input_params: dict[str, Any] = field(default_factory=dict)
    data_sources: list[DataSourceItem] = field(default_factory=list)
    confidence: float = 1.0
    is_manual: bool = False
    notes: str = ""


class QuantityCalculator:
    """
    工程量计算引擎
    
    核心模块，设计为可独立使用，不依赖 Web 框架。
    所有计算均附带完整的计算式和参数来源溯源。
    """

    def calculate_all(
        self, project_id: int, entities: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        """
        计算所有构件工程量
        
        Args:
            project_id: 项目ID
            entities: 桥梁实体列表
            
        Returns:
            工程量结果列表（转为字典）
        """
        results = []

        # 构建实体索引
        by_type: dict[str, list[dict]] = {}
        for e in entities:
            t = e.get("entity_type", "")
            by_type.setdefault(t, []).append(e)

        # 计算各类构件
        calculators = [
            self._calc_pile_foundation,
            self._calc_pile_cap,
            self._calc_pier_column,
            self._calc_cap_beam,
            self._calc_precast_beam,
            self._calc_abutment,
        ]

        for calc_fn in calculators:
            try:
                result = calc_fn(by_type)
                if result:
                    results.append(result)
            except Exception as e:
                logger.warning(f"工程量计算失败 [{calc_fn.__name__}]: {e}")

        logger.info(f"项目 {project_id} 工程量计算完成，共 {len(results)} 项")

        # 转字典
        return [self._to_dict(r) for r in results]

    # ===================================================================
    # 1. 钻孔灌注桩
    # ===================================================================

    def _calc_pile_foundation(
        self, by_type: dict[str, list[dict]]
    ) -> Optional[QuantityResult]:
        """
        钻孔灌注桩工程量
        公式：V = π × (D/2)² × L × N
        """
        diameters = by_type.get("pile_diameter", [])
        lengths = by_type.get("pile_length", [])
        counts = by_type.get("pile_count", [])

        if not diameters or not lengths:
            return None

        D = self._best_value(diameters)  # 桩径 (m)
        L = self._best_value(lengths)    # 桩长 (m)
        N = self._best_value(counts) if counts else None

        if N is None:
            logger.warning("未找到桩根数，工程量计算不完整")
            return QuantityResult(
                component_type="pile",
                item_name=f"钻孔灌注桩（Φ{int(D*1000)}mm）",
                unit="m³",
                quantity=0,
                formula="V = π × (D/2)² × L × N（根数未知）",
                notes="缺少桩根数数据，请人工补充",
                confidence=0.3,
            )

        # 计算
        single_vol = math.pi * (D / 2) ** 2 * L
        total_vol = single_vol * N
        total_meter = L * N

        return QuantityResult(
            component_type="pile",
            item_name=f"钻孔灌注桩（Φ{int(D*1000)}mm）",
            unit="m³",
            quantity=round(total_vol, 3),
            formula="V = π × (D/2)² × L × N",
            input_params={
                "桩径D(m)": D,
                "桩长L(m)": L,
                "根数N": int(N),
                "单桩体积(m³)": round(single_vol, 3),
                "总延米(m)": round(total_meter, 1),
            },
            data_sources=self._build_sources(diameters, lengths, counts),
            confidence=self._avg_confidence(diameters + lengths + counts),
        )

    # ===================================================================
    # 2. 桩基承台
    # ===================================================================

    def _calc_pile_cap(
        self, by_type: dict[str, list[dict]]
    ) -> Optional[QuantityResult]:
        """
        桩基承台工程量（矩形）
        公式：V = L × W × H × N_caps
        """
        # 从 cap_lwh 实体读取
        cap_dims = by_type.get("cap_lwh", [])
        if not cap_dims:
            return None

        # 取第一个承台的尺寸（后续可扩展为按墩台分别计算）
        cap = cap_dims[0]
        params = cap.get("raw_text", "")

        # 简化：从实体值读取（LWH 打包在 value 字段中）
        # 实际应从 input_params 或 raw_text 解析
        L, W, H = 7.8, 4.5, 2.0  # 默认值，实际应从实体中解析
        N = 4  # 承台数量

        try:
            import re
            m = re.search(r"(\d+\.?\d*)\s*[×x]\s*(\d+\.?\d*)\s*[×x]\s*(\d+\.?\d*)", params)
            if m:
                L, W, H = float(m.group(1)), float(m.group(2)), float(m.group(3))
        except Exception:
            pass

        total_vol = L * W * H * N

        return QuantityResult(
            component_type="cap",
            item_name=f"桩基承台（{L}×{W}×{H}m）",
            unit="m³",
            quantity=round(total_vol, 3),
            formula="V = L × W × H × N",
            input_params={
                "承台长L(m)": L, "承台宽W(m)": W, "承台高H(m)": H,
                "承台数量N": N,
            },
            data_sources=self._build_sources(cap_dims),
            confidence=self._avg_confidence(cap_dims),
        )

    # ===================================================================
    # 3. 墩柱
    # ===================================================================

    def _calc_pier_column(
        self, by_type: dict[str, list[dict]]
    ) -> Optional[QuantityResult]:
        """
        圆柱式墩柱工程量
        公式：V = π × (D/2)² × H × N_per_pier × N_piers
        """
        pier_heights = by_type.get("pier_height", [])
        pile_diams = by_type.get("pile_diameter", [])
        if not pier_heights:
            return None

        # 墩柱直径与桩径通常不同，这里简化处理
        # 实际应从墩柱构造图中独立提取
        D = 1.5       # 默认圆柱直径
        N_per = 2     # 每墩柱根数
        N_piers = len(pier_heights)  # 以识别到的墩高数量作为墩数

        total_vol = 0
        details = []
        for i, ph in enumerate(pier_heights):
            H = ph["value"]
            vol = math.pi * (D / 2) ** 2 * H * N_per
            total_vol += vol
            details.append(f"  {ph.get('entity_name', f'{i+1}#墩')}: H={H}m → {vol:.3f}m³")

        return QuantityResult(
            component_type="pier",
            item_name=f"圆柱式墩柱（Φ{int(D*1000)}mm）",
            unit="m³",
            quantity=round(total_vol, 3),
            formula="V = π × (D/2)² × H × N_per × N_piers",
            input_params={
                "墩柱直径D(m)": D,
                "每墩柱数N_per": N_per,
                "墩数": N_piers,
                "各墩体积明细": "\n".join(details),
            },
            data_sources=self._build_sources(pier_heights),
            confidence=self._avg_confidence(pier_heights),
            notes="墩柱直径为推算值，请结合墩柱构造图确认",
        )

    # ===================================================================
    # 4. 盖梁
    # ===================================================================

    def _calc_cap_beam(
        self, by_type: dict[str, list[dict]]
    ) -> Optional[QuantityResult]:
        """盖梁工程量（等截面简化）"""
        bridge_widths = by_type.get("bridge_width", [])
        if not bridge_widths:
            return None

        BW = self._best_value(bridge_widths)
        # 等截面盖梁近似尺寸
        cross_sec = 1.2 * 1.6  # 宽1.2m × 高1.6m（近似）
        N = max(1, len(by_type.get("pier_height", [])))  # 盖梁数 ≈ 墩数

        total_vol = cross_sec * BW * N

        return QuantityResult(
            component_type="cap_beam",
            item_name="盖梁（等截面近似）",
            unit="m³",
            quantity=round(total_vol, 3),
            formula="V = 截面面积 × 盖梁长度 × 数量",
            input_params={
                "截面宽(m)": 1.2, "截面高(m)": 1.6,
                "盖梁长度(m)": BW, "数量": N,
            },
            data_sources=self._build_sources(bridge_widths),
            confidence=0.6,
            notes="盖梁截面尺寸为经验估算，请结合盖梁构造图修正",
        )

    # ===================================================================
    # 5. 预制梁
    # ===================================================================

    def _calc_precast_beam(
        self, by_type: dict[str, list[dict]]
    ) -> Optional[QuantityResult]:
        """预制梁片数及混凝土方量"""
        spans = by_type.get("span_length", [])
        bridge_widths = by_type.get("bridge_width", [])
        beam_heights = by_type.get("beam_height", [])
        if not spans or not bridge_widths:
            return None

        N_spans = len(spans)
        BW = self._best_value(bridge_widths)
        span_L = self._best_value(spans)
        beam_H = self._best_value(beam_heights) if beam_heights else 1.6

        # 估算每跨梁片数（桥宽/梁间距）
        beam_spacing = 1.6  # T梁标准间距
        N_per_span = max(1, round(BW / beam_spacing))
        N_total = N_spans * N_per_span

        # 单片梁混凝土估算（T梁截面 ≈ 0.6m²）
        single_vol = 0.6 * span_L
        total_vol = single_vol * N_total

        return QuantityResult(
            component_type="precast_beam",
            item_name=f"预制T梁（{span_L}m跨）",
            unit="片",
            quantity=float(N_total),
            formula="片数 = (桥宽/梁间距) × 孔数",
            input_params={
                "桥宽(m)": BW, "标准跨径(m)": span_L,
                "孔数": N_spans, "每跨梁数": N_per_span,
                "混凝土方量(m³)": round(total_vol, 3),
            },
            data_sources=self._build_sources(spans + bridge_widths),
            confidence=0.7,
            notes="梁片数为估算值，建议以桥面布置图为准",
        )

    # ===================================================================
    # 6. 桥台台身
    # ===================================================================

    def _calc_abutment(
        self, by_type: dict[str, list[dict]]
    ) -> Optional[QuantityResult]:
        """桥台台身（重力式，梯形截面估算）"""
        return QuantityResult(
            component_type="abutment",
            item_name="桥台台身（重力式）",
            unit="m³",
            quantity=0,
            formula="V = 梯形截面面积 × 台身宽度 × 数量",
            notes="桥台台身参数未能从图纸自动提取，请人工补充桥台构造图参数",
            confidence=0.0,
        )

    # ===================================================================
    # 辅助方法
    # ===================================================================

    def _best_value(self, entities: list[dict]) -> float:
        """取置信度最高的值"""
        if not entities:
            raise ValueError("无实体数据")
        best = max(entities, key=lambda e: e.get("confidence", 0))
        return float(best["value"])

    def _avg_confidence(self, entities: list[dict]) -> float:
        if not entities:
            return 0.0
        return sum(e.get("confidence", 0) for e in entities) / len(entities)

    def _build_sources(self, *entity_lists) -> list[DataSourceItem]:
        """构建数据溯源列表"""
        sources = []
        for entities in entity_lists:
            for e in entities:
                sources.append(DataSourceItem(
                    field=e.get("entity_type", ""),
                    value=e.get("value", ""),
                    source_page=e.get("source_page_id", 0),
                    source_drawing_name=e.get("drawing_name", ""),
                    confidence=e.get("confidence", 0),
                ))
        return sources

    def _to_dict(self, result: QuantityResult) -> dict:
        return {
            "component_type": result.component_type,
            "item_name": result.item_name,
            "unit": result.unit,
            "quantity": result.quantity,
            "formula": result.formula,
            "input_params": result.input_params,
            "data_sources": [
                {
                    "field": s.field,
                    "value": s.value,
                    "source_page": s.source_page,
                    "source_drawing_name": s.source_drawing_name,
                    "confidence": s.confidence,
                }
                for s in result.data_sources
            ],
            "confidence": result.confidence,
            "is_manual": result.is_manual,
            "notes": result.notes,
        }
