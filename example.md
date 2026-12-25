# 产品设计评审 · 从草稿到交付





```mermaid
flowchart TD
    A[整理需求与原型] --> B{通过？}
    B -->|需调整| C[补充交互说明]
    C --> A
    B -->|通过| D[生成交付文档]
    D --> E[研发排期]
    D --> F[测试设计]
    style A fill:#125476,color:#fff,stroke:#125476
    style B fill:#e7f5ff,color:#123952,stroke:#3384b6
    style C fill:#fff2de,color:#854407,stroke:#efb156
    style D fill:#057e71,color:#fff,stroke:#057e71
    style E fill:#e2f8f4,color:#075e54,stroke:#3bab9c
    style F fill:#e2f8f4,color:#075e54,stroke:#3bab9c
```

## 交付清单

|材料|验收重点|负责人|
|---|---|---|
|交互原型|主流程和异常分支均可演示|设计|
|需求文档|标明功能范围与版本边界|产品|
|测试清单|覆盖正常、异常和重试场景|测试|