"""
报告生成模块 - 生成冲突检测报告

支持输出格式：
  - PDF（ReportLab）
  - HTML（内嵌样式，可直接打印）
  - DOCX（python-docx，可选依赖）

设计原则：
  - 独立可复用模块，不依赖 Web 框架
  - 支持中文，使用系统字体
  - 报告内容包括：封面、摘要统计、冲突详情、构件汇总
"""

import io
import logging
from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal

logger = logging.getLogger(__name__)


@dataclass
class ConflictData:
    """冲突数据结构"""
    rule_id: str
    description: str
    severity: str   # CRITICAL / MAJOR / MINOR
    status: str
    expected_value: str = ""
    actual_value: str = ""
    comment: str = ""


@dataclass
class ReportData:
    """报告数据"""
    project_name: str
    project_id: int
    generated_at: str = ""
    conflicts: list[ConflictData] = field(default_factory=list)
    quantities: list[dict] = field(default_factory=list)
    summary: dict = field(default_factory=dict)

    def __post_init__(self):
        if not self.generated_at:
            self.generated_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")


class ReportGenerator:
    """
    报告生成器

    用法：
        generator = ReportGenerator()
        pdf_bytes = generator.generate(data, format="pdf")
        html_str = generator.generate(data, format="html")
    """

    SEVERITY_LABELS = {
        "CRITICAL": "严重",
        "MAJOR": "重要",
        "MINOR": "一般",
    }
    SEVERITY_COLORS_HTML = {
        "CRITICAL": "#ff4d4f",
        "MAJOR": "#fa8c16",
        "MINOR": "#52c41a",
    }

    def generate(
        self,
        data: ReportData,
        format: Literal["pdf", "html"] = "html",
    ) -> bytes:
        """
        生成报告

        Args:
            data: 报告数据
            format: 输出格式 pdf / html

        Returns:
            报告内容的字节数组
        """
        if format == "pdf":
            return self._generate_pdf(data)
        else:
            html = self._generate_html(data)
            return html.encode("utf-8")

    # ==================== HTML 报告 ====================

    def _generate_html(self, data: ReportData) -> str:
        total = len(data.conflicts)
        critical = sum(1 for c in data.conflicts if c.severity == "CRITICAL")
        major = sum(1 for c in data.conflicts if c.severity == "MAJOR")
        minor = sum(1 for c in data.conflicts if c.severity == "MINOR")
        open_count = sum(1 for c in data.conflicts if c.status == "OPEN")

        # 冲突表格行
        rows = ""
        for i, c in enumerate(data.conflicts, 1):
            color = self.SEVERITY_COLORS_HTML.get(c.severity, "#666")
            label = self.SEVERITY_LABELS.get(c.severity, c.severity)
            rows += f"""
            <tr>
                <td>{i}</td>
                <td><code>{c.rule_id}</code></td>
                <td>{c.description}</td>
                <td><span style="color:{color};font-weight:bold">{label}</span></td>
                <td>{c.expected_value or '-'}</td>
                <td>{c.actual_value or '-'}</td>
                <td>{c.status}</td>
            </tr>"""

        html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>智能审图冲突检测报告 - {data.project_name}</title>
<style>
  body {{ font-family: "Microsoft YaHei", "SimHei", Arial, sans-serif;
          font-size: 13px; color: #333; margin: 0; padding: 20px; }}
  h1 {{ font-size: 20px; text-align: center; margin-bottom: 5px; }}
  .subtitle {{ text-align: center; color: #666; margin-bottom: 20px; font-size: 12px; }}
  .summary-cards {{ display: flex; gap: 16px; margin: 20px 0; flex-wrap: wrap; }}
  .card {{ flex: 1; min-width: 120px; padding: 12px 16px; border-radius: 6px;
           background: #f5f5f5; text-align: center; }}
  .card .num {{ font-size: 28px; font-weight: bold; }}
  .card.critical {{ background: #fff2f0; color: #ff4d4f; }}
  .card.major {{ background: #fff7e6; color: #fa8c16; }}
  .card.minor {{ background: #f6ffed; color: #52c41a; }}
  .card.total {{ background: #e6f7ff; color: #1677ff; }}
  table {{ width: 100%; border-collapse: collapse; margin-top: 16px; }}
  th {{ background: #fafafa; padding: 8px 12px; border: 1px solid #e8e8e8;
       font-weight: 600; text-align: left; }}
  td {{ padding: 8px 12px; border: 1px solid #e8e8e8; vertical-align: top; }}
  tr:nth-child(even) {{ background: #fafafa; }}
  h2 {{ font-size: 15px; border-left: 4px solid #1677ff;
        padding-left: 8px; margin: 24px 0 12px; }}
  .footer {{ text-align: center; color: #999; font-size: 11px; margin-top: 30px;
             border-top: 1px solid #eee; padding-top: 12px; }}
  @media print {{ body {{ padding: 0; }} }}
</style>
</head>
<body>
<h1>公路桥梁智能审图冲突检测报告</h1>
<p class="subtitle">项目：{data.project_name} | 生成时间：{data.generated_at}</p>

<h2>统计摘要</h2>
<div class="summary-cards">
  <div class="card total"><div class="num">{total}</div>冲突总数</div>
  <div class="card critical"><div class="num">{critical}</div>严重</div>
  <div class="card major"><div class="num">{major}</div>重要</div>
  <div class="card minor"><div class="num">{minor}</div>一般</div>
  <div class="card"><div class="num">{open_count}</div>待处理</div>
</div>

<h2>冲突详情</h2>
<table>
  <thead>
    <tr>
      <th>#</th><th>规则ID</th><th>冲突描述</th><th>严重程度</th>
      <th>期望值</th><th>实际值</th><th>状态</th>
    </tr>
  </thead>
  <tbody>{rows}</tbody>
</table>

<div class="footer">
  本报告由 PDFCAD-Get 智能审图系统自动生成 | {data.generated_at}
</div>
</body>
</html>"""
        return html

    # ==================== PDF 报告 ====================

    def _generate_pdf(self, data: ReportData) -> bytes:
        """使用 ReportLab 生成 PDF"""
        try:
            from reportlab.lib.pagesizes import A4
            from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
            from reportlab.lib.units import mm
            from reportlab.lib import colors
            from reportlab.platypus import (
                SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
            )
            from reportlab.pdfbase import pdfmetrics
            from reportlab.pdfbase.ttfonts import TTFont
            import os

            # 尝试注册中文字体
            font_name = "Helvetica"
            for font_path in [
                "C:/Windows/Fonts/msyh.ttc",  # Windows 微软雅黑
                "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",  # Linux 文泉驿
                "/System/Library/Fonts/PingFang.ttc",  # macOS
            ]:
                if os.path.exists(font_path):
                    try:
                        pdfmetrics.registerFont(TTFont("ChineseFont", font_path))
                        font_name = "ChineseFont"
                        break
                    except Exception:
                        pass

            buffer = io.BytesIO()
            doc = SimpleDocTemplate(buffer, pagesize=A4,
                                    leftMargin=20*mm, rightMargin=20*mm,
                                    topMargin=20*mm, bottomMargin=20*mm)
            styles = getSampleStyleSheet()
            story = []

            # 标题
            title_style = ParagraphStyle("title", fontName=font_name,
                                         fontSize=16, alignment=1, spaceAfter=8)
            story.append(Paragraph("公路桥梁智能审图冲突检测报告", title_style))

            subtitle_style = ParagraphStyle("subtitle", fontName=font_name,
                                            fontSize=10, alignment=1, spaceAfter=20, textColor=colors.grey)
            story.append(Paragraph(
                f"项目：{data.project_name} | 生成时间：{data.generated_at}", subtitle_style))

            story.append(Spacer(1, 10))

            # 统计表格
            total = len(data.conflicts)
            critical = sum(1 for c in data.conflicts if c.severity == "CRITICAL")
            major = sum(1 for c in data.conflicts if c.severity == "MAJOR")
            minor = total - critical - major

            stat_data = [
                ["冲突总数", "严重", "重要", "一般"],
                [str(total), str(critical), str(major), str(minor)],
            ]
            stat_table = Table(stat_data, colWidths=[40*mm]*4)
            stat_table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.lightblue),
                ("FONTNAME", (0, 0), (-1, -1), font_name),
                ("FONTSIZE", (0, 0), (-1, -1), 10),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ]))
            story.append(stat_table)
            story.append(Spacer(1, 16))

            # 冲突明细
            header_style = ParagraphStyle("h2", fontName=font_name, fontSize=12, spaceAfter=8)
            story.append(Paragraph("冲突详情", header_style))

            conflict_header = ["#", "规则ID", "冲突描述", "严重程度", "状态"]
            conflict_rows = [conflict_header]
            for i, c in enumerate(data.conflicts, 1):
                conflict_rows.append([
                    str(i),
                    c.rule_id,
                    Paragraph(c.description[:80], ParagraphStyle("td", fontName=font_name, fontSize=8)),
                    self.SEVERITY_LABELS.get(c.severity, c.severity),
                    c.status,
                ])

            conflict_table = Table(conflict_rows, colWidths=[10*mm, 20*mm, 85*mm, 20*mm, 20*mm])
            conflict_table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.grey),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, -1), font_name),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.lightyellow]),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.grey),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]))
            story.append(conflict_table)

            doc.build(story)
            return buffer.getvalue()

        except ImportError:
            logger.warning("reportlab not installed, falling back to HTML→bytes")
            html = self._generate_html(data)
            return html.encode("utf-8")
        except Exception as e:
            logger.error(f"PDF generation failed: {e}")
            html = self._generate_html(data)
            return html.encode("utf-8")
