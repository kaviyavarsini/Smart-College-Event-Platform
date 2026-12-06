package com.example.backend.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LotSummaryDto {
    private long total;
    private long assigned;
    private long available;
}
