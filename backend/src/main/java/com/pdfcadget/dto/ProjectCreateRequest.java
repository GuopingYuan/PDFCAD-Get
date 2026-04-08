package com.pdfcadget.dto;

import lombok.Data;
import jakarta.validation.constraints.NotBlank;

@Data
public class ProjectCreateRequest {
    @NotBlank(message = "项目名称不能为空")
    private String name;
    private String description;
    private String location;
    private String designUnit;
}
