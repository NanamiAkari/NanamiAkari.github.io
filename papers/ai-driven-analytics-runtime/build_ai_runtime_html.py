from pathlib import Path
import base64

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"


def img_data(name: str) -> str:
    return "data:image/png;base64," + base64.b64encode((ASSETS / name).read_bytes()).decode("ascii")


imgs = {
    name: img_data(name)
    for name in [
        "figure-1-runtime-comparison.png",
        "figure-2-context-physical-plan.png",
        "table-1-kramabench.png",
        "table-2-enron.png",
    ]
}

html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AI-Driven Analytics Runtime 论文解读</title>
  <style>
    :root {{
      --ink: #142033;
      --muted: #536176;
      --line: #d8e0ea;
      --paper: #f7f9fb;
      --panel: #ffffff;
      --blue: #245bd6;
      --teal: #0f766e;
      --amber: #9a6700;
      --red: #b42318;
      --shadow: 0 18px 44px rgba(20, 32, 51, .10);
    }}
    * {{ box-sizing: border-box; }}
    html {{ scroll-behavior: smooth; }}
    body {{
      margin: 0;
      color: var(--ink);
      background: var(--paper);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", "Noto Sans CJK SC", Arial, sans-serif;
      line-height: 1.72;
    }}
    a {{ color: var(--blue); text-decoration: none; }}
    a:hover {{ text-decoration: underline; }}
    .nav {{
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgba(247,249,251,.9);
      backdrop-filter: blur(18px);
      border-bottom: 1px solid var(--line);
    }}
    .nav-inner {{
      max-width: 1160px;
      margin: 0 auto;
      padding: 12px 22px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 18px;
    }}
    .brand {{ font-weight: 850; }}
    .links {{ display: flex; gap: 14px; flex-wrap: wrap; font-size: 14px; }}
    .links a {{ color: #314156; }}
    .hero {{ max-width: 1160px; margin: 0 auto; padding: 72px 22px 44px; }}
    .kicker {{ color: var(--teal); font-size: 13px; font-weight: 850; letter-spacing: 1.2px; text-transform: uppercase; }}
    h1 {{ font-size: clamp(40px, 7vw, 76px); line-height: 1.04; margin: 14px 0 20px; max-width: 1060px; letter-spacing: 0; }}
    .subtitle {{ max-width: 920px; font-size: 21px; color: var(--muted); margin: 0 0 28px; }}
    .meta {{ display: flex; gap: 10px; flex-wrap: wrap; }}
    .pill {{ border: 1px solid var(--line); background: rgba(255,255,255,.76); padding: 7px 12px; border-radius: 999px; font-size: 14px; color: #344257; }}
    main {{ max-width: 1160px; margin: 0 auto; padding: 0 22px 86px; }}
    section {{ padding: 46px 0; border-top: 1px solid var(--line); }}
    h2 {{ font-size: 32px; line-height: 1.2; margin: 0 0 18px; letter-spacing: 0; }}
    h3 {{ font-size: 21px; margin: 0 0 9px; letter-spacing: 0; }}
    p {{ margin: 0 0 14px; }}
    .grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }}
    .grid.two {{ grid-template-columns: repeat(2, 1fr); }}
    .card {{ background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 22px; box-shadow: 0 10px 26px rgba(20,32,51,.05); }}
    .card p, li {{ color: #344257; }}
    .num {{ font-size: 40px; font-weight: 900; color: var(--teal); line-height: 1; margin-bottom: 7px; }}
    figure {{ margin: 22px 0; background: #fff; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; box-shadow: var(--shadow); }}
    figure img {{ display: block; width: 100%; height: auto; }}
    figcaption {{ padding: 12px 16px; color: var(--muted); font-size: 14px; background: #fbfcfe; border-top: 1px solid var(--line); }}
    .flow {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin: 20px 0; }}
    .step {{ min-height: 220px; background: white; border: 1px solid var(--line); border-radius: 8px; padding: 19px; }}
    .step .tag {{ display: inline-flex; width: 34px; height: 34px; align-items: center; justify-content: center; background: var(--blue); color: #fff; border-radius: 50%; font-weight: 850; margin-bottom: 12px; }}
    .callout {{ background: #edf8f6; border: 1px solid #b7ddd7; border-left: 5px solid var(--teal); border-radius: 8px; padding: 20px 22px; margin: 20px 0; }}
    .warning {{ background: #fff8ed; border-color: #f6d6a9; border-left-color: var(--amber); }}
    .danger {{ background: #fff1f2; border-color: #fecdd3; border-left-color: var(--red); }}
    .table-wrap {{ overflow-x: auto; border: 1px solid var(--line); border-radius: 8px; background: white; margin: 18px 0; }}
    table {{ width: 100%; border-collapse: collapse; min-width: 760px; }}
    th, td {{ border-bottom: 1px solid var(--line); padding: 11px 12px; text-align: left; vertical-align: top; }}
    th {{ background: #eef3f8; font-weight: 850; }}
    tr:last-child td {{ border-bottom: 0; }}
    pre {{ background: #111827; color: #eef6ff; border-radius: 8px; padding: 18px; overflow-x: auto; white-space: pre-wrap; }}
    code {{ background: #edf2f7; border: 1px solid #d7e0ea; border-radius: 6px; padding: 1px 6px; }}
    .quote {{ border-left: 4px solid var(--blue); padding-left: 18px; font-size: 20px; color: #263449; }}
    .small {{ color: var(--muted); font-size: 14px; }}
    @media (max-width: 900px) {{
      .grid, .grid.two, .flow {{ grid-template-columns: 1fr; }}
      .nav-inner {{ align-items: flex-start; flex-direction: column; gap: 8px; }}
      .hero {{ padding-top: 48px; }}
      h1 {{ font-size: 40px; }}
      table {{ min-width: 680px; }}
    }}
  </style>
</head>
<body>
  <nav class="nav">
    <div class="nav-inner">
      <div class="brand">AI Analytics Runtime 解读</div>
      <div class="links">
        <a href="#summary">核心结论</a>
        <a href="#problem">问题</a>
        <a href="#runtime">Runtime</a>
        <a href="#context">Context</a>
        <a href="#experiments">实验</a>
        <a href="#dataengine">项目落地</a>
      </div>
    </div>
  </nav>

  <header class="hero">
    <div class="kicker">CIDR 2026 · Deep Research · Semantic Operators · Analytics Runtime</div>
    <h1>Deep Research 要变成真正的数据分析系统，需要一个 Runtime</h1>
    <p class="subtitle">这篇论文的核心观点是：数据分析 Agent 不能只靠自由写 Python，也不能只靠固定 semantic operators。理想的 AI-driven analytics runtime 要同时具备 Agent 的灵活规划能力和数据库系统的优化执行能力。</p>
    <div class="meta">
      <span class="pill">论文：Russo et al. · CIDR 2026</span>
      <span class="pill">官方标题：Deep Research is the New Analytics System</span>
      <span class="pill">本地 PDF 已保存</span>
      <span class="pill">关键词：Runtime / semantic operators / CodeAgent / Context</span>
    </div>
  </header>

  <main>
    <section id="summary">
      <h2>核心结论</h2>
      <div class="grid">
        <div class="card">
          <h3>做了什么</h3>
          <p>作者扩展 Palimpzest，加入 <code>Context</code> 抽象，以及两个由 CodeAgent 实现的新语义算子：<code>search</code> 和 <code>compute</code>。</p>
        </div>
        <div class="card">
          <h3>解决什么问题</h3>
          <p>Deep Research Agent 会写代码、会探索数据，但执行计划经常很粗糙；semantic operators 可优化，但太静态。论文试图把二者合在一个 runtime 中。</p>
        </div>
        <div class="card">
          <h3>和智能问数关系</h3>
          <p>它把“问数 Agent”从 prompt/SQL 生成问题提升到 runtime 问题：任务计划、算子选择、上下文复用、物化中间结果、成本优化。</p>
        </div>
      </div>
    </section>

    <section id="problem">
      <h2>为什么现有两类方法都不够</h2>
      <figure>
        <img src="{imgs['figure-1-runtime-comparison.png']}" alt="Runtime comparison" />
        <figcaption>图 1：左边说明手写 semantic operator program 难处理交互式复杂分析；右边说明普通 Deep Research Agent 会走捷径，导致召回低。原型通过让 Agent 写优化后的 Palimpzest 程序来改进。</figcaption>
      </figure>
      <div class="grid two">
        <div class="card">
          <h3>Semantic Operators 的问题</h3>
          <p>像 AI filter、AI map、AI join 这样的算子能被优化，但程序一旦写死，面对需要探索、多文件推理、动态修正的分析任务就不够灵活。</p>
        </div>
        <div class="card">
          <h3>Deep Research 的问题</h3>
          <p>Agent 能动态写代码、读文件、调工具，但常见问题是执行不彻底：只读少量文件、用简单关键词过滤、提前停止，导致 recall 和 F1 低。</p>
        </div>
      </div>
      <div class="callout">
        <strong>论文主张：</strong>AI analytics runtime 应该像数据库一样优化执行计划，同时像 Deep Research 一样允许动态探索和修正。
      </div>
    </section>

    <section id="runtime">
      <h2>Runtime 设计</h2>
      <div class="flow">
        <div class="step">
          <div class="tag">1</div>
          <h3>Context</h3>
          <p>把数据集、描述、工具、访问方法和中间结果包装成一个可传递对象，供 Agent 和算子使用。</p>
        </div>
        <div class="step">
          <div class="tag">2</div>
          <h3>Search Operator</h3>
          <p>让 Agent 在数据集中搜索、探索、收集信息，并产出更新后的 Context。</p>
        </div>
        <div class="step">
          <div class="tag">3</div>
          <h3>Compute Operator</h3>
          <p>让 Agent 根据 Context 写 Palimpzest 程序或代码，计算最终结果。</p>
        </div>
        <div class="step">
          <div class="tag">4</div>
          <h3>Optimization</h3>
          <p>复用数据库优化思想：query rewrite、cost-based optimization、physical operator optimization、materialized Context。</p>
        </div>
      </div>
      <figure>
        <img src="{imgs['figure-2-context-physical-plan.png']}" alt="Context and physical plan" />
        <figcaption>图 2：Palimpzest 程序和物理计划。search operator 先扩充 Context，compute operator 再使用中间 Context 执行计算。</figcaption>
      </figure>
      <pre>ds = pz.Context(
    path="legal/",
    desc="FTC data on fraud and identity theft reports"
)

ds = ds.search("thefts info")
ds = ds.compute("2024 thefts")

# Runtime 可以优化 search/compute 的执行方式：
# - 选择便宜模型还是强模型
# - 是否复用 materialized Context
# - 是否拆分复杂 compute
# - 是否插入额外 search 辅助 compute</pre>
    </section>

    <section id="context">
      <h2>Context 为什么关键</h2>
      <p>论文中的 Context 类似数据分析过程里的“可物化中间状态”。它不只是数据引用，还包括自然语言描述、访问方法、工具、Agent 生成的中间发现。</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Context 内容</th><th>作用</th><th>智能问数映射</th></tr></thead>
          <tbody>
            <tr><td>数据路径/数据集引用</td><td>告诉算子在哪里读数据</td><td>数仓表、文件、向量库、文档库</td></tr>
            <tr><td>自然语言描述</td><td>帮助 Agent 理解数据含义</td><td>表描述、字段口径、业务语义</td></tr>
            <tr><td>访问方法</td><td>支持迭代、索引、top-k、工具调用</td><td>SQL、MCP tool、检索接口、指标服务</td></tr>
            <tr><td>中间结果</td><td>作为后续算子的输入</td><td>schema linking 结果、候选 SQL、临时表、结果摘要</td></tr>
            <tr><td>Materialized Context</td><td>复用之前执行结果</td><td>智能问数缓存、上下文缓存、查询计划缓存</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section id="experiments">
      <h2>实验结果</h2>
      <div class="grid two">
        <figure>
          <img src="{imgs['table-1-kramabench.png']}" alt="Kramabench table" />
          <figcaption>表 1：在 Kramabench 查询上，PZ compute 的错误率最低，但耗时较高。它验证了动态 compute 能解决手写 semantic program 难处理的任务。</figcaption>
        </figure>
        <figure>
          <img src="{imgs['table-2-enron.png']}" alt="Enron table" />
          <figcaption>表 2：在 Enron 邮件查询上，PZ compute 达到和 CodeAgent+ 同样的 F1，但成本和时间大幅降低。</figcaption>
        </figure>
      </div>
      <div class="grid">
        <div class="card">
          <div class="num">1.95x</div>
          <h3>F1 提升</h3>
          <p>摘要中报告，相比标准 open Deep Research agent，原型最高达到 1.95x F1-score。</p>
        </div>
        <div class="card">
          <div class="num">76.8%</div>
          <h3>成本节省</h3>
          <p>相比把 semantic operators 当工具交给 CodeAgent+ 手动调用，compute 节省 76.8% 成本。</p>
        </div>
        <div class="card">
          <div class="num">72.7%</div>
          <h3>运行时间节省</h3>
          <p>同一设置下，compute 节省 72.7% runtime，原因是 Palimpzest 的执行引擎避免了冗余算子调用。</p>
        </div>
      </div>
      <div class="callout danger">
        <strong>限制：</strong>实验只有两个示例查询，且原型紧耦合 Palimpzest。它是 vision/prototype，不是完整产品级 runtime。
      </div>
    </section>

    <section id="dataengine">
      <h2>对智能问数/数仓 Agent 的落地启发</h2>
      <p>如果你的项目已有 skill + MCP + SQL 生成链路，这篇论文的价值在于提醒：需要把 Agent 的每一步变成 runtime 可管理对象，而不是让 LLM 自由串 prompt。</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>论文概念</th><th>智能问数落地</th><th>建议</th></tr></thead>
          <tbody>
            <tr><td>Context</td><td>一次问数任务的执行状态</td><td>保存用户问题、意图、schema linking、候选 SQL、执行结果、错误反馈</td></tr>
            <tr><td>search</td><td>探索/补充信息</td><td>查字段目录、样例值、文档、历史问法、数据血缘</td></tr>
            <tr><td>compute</td><td>生成并执行查询计划</td><td>生成 SQL、调用 MCP、聚合结果、生成图表数据</td></tr>
            <tr><td>materialized Context</td><td>缓存中间状态</td><td>缓存 schema linking、查询计划、临时结果，供后续问题复用</td></tr>
            <tr><td>optimizer</td><td>调度策略</td><td>决定何时用强模型、何时只查缓存、何时拆分问题、何时插入补充检索</td></tr>
          </tbody>
        </table>
      </div>
      <div class="callout">
        <strong>工程建议：</strong>把智能问数链路设计成 runtime：每一步有输入、输出、成本、耗时、错误、缓存键。这样才能做回放、调优、降本和可靠性评估。
      </div>
    </section>

    <section id="review">
      <h2>评价</h2>
      <div class="grid two">
        <div class="card">
          <h3>创新点</h3>
          <p>它不是再做一个数据分析 Agent，而是提出 Agentic analytics 应该有 runtime 和 optimizer，方向更接近数据库系统研究。</p>
        </div>
        <div class="card">
          <h3>局限</h3>
          <p>当前实现范围小，实验少，主要验证方向。生产系统还要补权限、数据版本、失败恢复、并发、观测、成本预算和安全边界。</p>
        </div>
      </div>
      <p class="quote">结论：这篇适合指导“智能问数 harness/runtime”的架构设计。核心不是让 Agent 更会写代码，而是让 Agent 的代码、工具调用和语义算子进入一个可优化的执行框架。</p>
      <h3>资料来源</h3>
      <p>官方 PDF：<a href="https://www.vldb.org/cidrdb/papers/2026/p30-russo.pdf">https://www.vldb.org/cidrdb/papers/2026/p30-russo.pdf</a></p>
      <p class="small">本页面根据 CIDR 官方 PDF 本地抽取正文与图表生成。当前环境未暴露 paper2html skill，因此使用等价本地流程完成。</p>
    </section>
  </main>
</body>
</html>
"""

(ROOT / "index.html").write_text(html, encoding="utf-8")
print(ROOT / "index.html")
print(len(html))
