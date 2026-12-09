# 响应字段身份、旧链接与查询回归验收（2026-12-09）

本轮继续修复前次100条查询审计发现的响应字段冲突，同时在独立 RCA PR #1614 修复 C# 指南分类遗漏。两个 PR 保持分开；没有合并、部署或提升生产索引。

## 已实现的根因修复

维护源中的 `200` / `非 200`、`201` / `非 201`、`2XX` / `非 2XX` 经过原通用slug后会重名。云转码 `template-create` / `template-query` 的 `status` 是已复现例子；同一问题也影响其它响应字段与Header。遍历维护OpenAPI源得到45组有碰撞的状态范围。

响应身份现在读取同一操作的完整原始状态集合：保留标准HTTP/default以及没有碰撞的旧slug，只对发生碰撞的自定义状态编码；编码命名空间不会覆盖既有slug。body、Header、字段目录与hash恢复共用该规则。完整media根先精确匹配，再取最具体字段根；Header按实际完整ID匹配，最后处理旧短别名。双locale测试包括状态前缀200-extra、Header名extra-X和MIME application/json-field-extra等已确认反例。

索引导出同时拒绝重复DOM字段ID与重复目录anchor，即使目录重复项只对应一个DOM节点也不允许静默合并。编码内部的status/headers标记不再变成伪造HTTP限定路径；真实数字/default限定与实际JSON路径保留。真实API验证 `response.201.project.status` 返回正确201嵌套字段，而不存在的flat `response.201.status` 和 `response.status.message` 不被当作精确定义返回。

兼容层支持旧hex字段地址、短字段别名及root + path + s-highlight复制地址。它复用原有整数组JSON、JSON-per-item、旧分隔符三种path协议，在同页登记全部候选后只迁移唯一目标，保留history/query；已有canonical优先，歧义旧地址不猜测目标。没有增加重复DOM别名ID。

维护的指南/OpenAPI参数语义没有为这些查询改变。33个被旧响应身份合并的字段定义现在独立记录；页面仍为6510，记录103523→103556，字段定义2306→2339。这是定义上下文恢复，不以结果条数增长评价搜索质量。

## 固定134条查询与135个逐目标行

继续使用修改前已固定的原50、已有REST34和跨产品新50，未改查询、筛选、目标或失败预期。新增50仍明确是维护内容/目录代表性样本，不是新抽取的线上日志。

[完整135行CSV](2026-12-09-response-field-query-diff-134.csv) 记录请求/有效筛选、来源与相关性、目标主链接/卡片排名、分类/平台、ID计数、原始约束、返回URL变化、窗口限制与实际索引revision。

| 集合 | 正向命中 before → after | 第1张 before → after | 约束失败 before → after |
| --- | --- | --- | --- |
| 原50（47正向） | 33/47 → 33/47 | 20 → 20 | 2 → 2 |
| REST34（35个字段/文档目标） | 34/34 → 34/34 | 30 → 30 | 0 → 0 |
| 跨产品新50 | 50/50 → 50/50 | 47 → 47 | 0 → 0 |

这些是独立REST分支上的结果，不能称134条全部通过。控制台、会议、RN、导航等内容/元数据变化属于独立#1614；该PR的本轮原50已由44/47→45/47，只有C#目标未命中→第3张，新50不变，另有历史目标及过宽原始约束保留。两分支结果不混合成已合并或线上分数。

冻结目标没有新增丢失或降排，未新增分类约束失败。短词start仍触及500页窗口；不声明窗口外召回。所有其它返回链接中仅5个发生URI变化，均为console非201响应的flat status：旧scope误写201，新scope明确非201；源中成功201只有嵌套project.status。字段、类型、说明、接口均保留，章节位次仍为4126–4130，没有用总体均值掩盖。旧地址兼容另作真实浏览器验收。

## 已记录版本与证据边界

这段134查询证据绑定rebase前查询/索引实现 `9073d951ec813794762973a50c8f0cf4ac6324a5`，renderer `f25886395fb6cde91ba86d7d31f594ade6a136a5`；后续旧地址兼容补丁及最新main的重跑结果见下面独立记录，旧结果不冒充新基线。

| 版本 | before | after |
| --- | --- | --- |
| 索引revision | 0e1b47bf8d2aa7ee7e9b52e23b18127e50e00bf2 | 9073d951ec813794762973a50c8f0cf4ac6324a5 |
| 索引checksum | 104619445a9ae77cc860ada006f2f31801c08a224f4d5d7479882c3c319592d9 | 89cb785cb2bce75d887941adac942f87396cceeb469fcbcc82dcc6e83ca2ca1e |
| 记录文件SHA-256 | aaccefbd4d25012983b0c326ff5a05048b59f81d6edf25cdda1f692be6def4a0 | 26d942ac704a21c9cde470de8b882f2261a357c6e9e4584d9a61411c6b6538bf |
| 引擎/运行时 | Meilisearch1.12.8 / Node26.13.0 / Bun1.4.4 | 相同隔离环境 |

实际 `_docs_release` revision/checksum/count均核对，没有promote。after对全部117个OpenAPI页面使用生产导出器重新提取；101100条未改变的非OpenAPI记录保持对象及顺序相同。旧内容tree `33749d251f972c4abd990f4d46e217c9bd3a9eda` 未变，非OpenAPI提取逻辑未变。最终构建的全部117页/2339字段目录与索引及提取快照逐项相同，每一ID及目录身份唯一。

本轮before/after API均新采集；before静态存在性复用本日早些时候同一C6索引/构建回执，134条before的返回URL集合逐项等于该次wire，没有重新运行旧前端浏览器之声称。after对实际构建HTML新检查26057次返回主/折叠链接，没有缺页或缺ID；SDK历史空anchor/紧邻标题以及167条既有跨平台重复ID仍有独立限制，不能把“ID存在”等同于所有锚点唯一。构建后Node与源码服务134条的排名、目标、metadata、URL及总数一致。

## 已完成的功能交互快照

旧兼容层之前，成功响应status和错误响应独有message的真实搜索卡片点击/刷新/返回为8/8，非成功status目录URL的真实fresh/刷新为4/4；桌面1440×900、手机CSS视口390×844。都要求正确响应面板、唯一ID、字段名与说明起点处于实测页头下方、刷新新loader及查询/筛选返回保留。两张桌面/手机截图已由Agent目视检查。

最初探针错误要求q=status同时展示同一接口两个同名响应定义；既有组织方式每接口只保留一个最佳结果。该探针结果保留，但不通过增加结果条数“修好”。正确的成功/错误字段点击及同名字段直达分开计量。

旧快照字段门禁中文24状态、英文20状态通过；旧Global全量443页/3416状态通过。字体为记录摘要一致的声明WOFF2缓存，不代表生产CDN/CORS或真实设备认证。早前一次Global图片加载/证书失败保留为失败；后续同URL完整运行通过，未豁免图片检查。独立Standards/Spec已逐项复核已确认反例，不替代最终重建、API负责人或独立人工签字。

## 最新main rebase与新验收

2026-12-09按用户要求将#1621、#1614均rebase到 `c97b567996cbafb28c0c848ca5fa73301610f92d`。共享清单和test:api-quality冲突保留了主分支新检查及本轮字段/hash/codec检查；修复源码通过range-diff核对，未丢失意图。生成文件旧差异保留stash和patch，并按新来源重新生成。

- REST候选 `065ddf3297724900b4e9b137a30daf06babd0009`；RCA候选 `83e5112f4dfa0b014e6c7e98cd54714ad3b088de`；Global验收镜像 `77141734dbabaca6672d8f24f90100213bbd0dde`。
- rebase后types、lint通过；REST API回归65文件/968项通过，RCA针对性138项通过；共享文件/命令114项逐字节比较通过。
- CN完整生产构建7255份HTML、Global完整生产构建2134份HTML均完成。main带入的显式上游空页warning传递/校验已解决旧Java Common构建阻塞；该旧INCOMPLETE不再作为当前限制。
- 两区域`all`浏览器门禁均为INCOMPLETE：声明字体MiSans-Regular.woff2下载遇到TLS自签名证书错误，尚未开始页面扫描（0状态）。未禁用证书验证，也未把旧全量PASS当作当前结果。
- 现有声明URL及摘要校验一致的字体缓存下，最新构建字段门禁CN24/Global20状态通过；这是缓存字节证据，不是生产CDN可用性证据。
- 5条真实旧字段URI × 桌面/手机的fresh/刷新共10组通过：唯一目标、正确非201响应、名称与说明起点在实测页头下方。完整117页/2339字段的DOM/catalog/索引及快照逐项一致，无重复身份。
- 新生产语料103556记录/6510页，与旧9073语料的解析数组（含顺序）完全相等；没有新增、删除或字段变化。当前内容tree `c7c12b8b51ab7e7e47c4b3b20f01dde67897df74`；新导出文件SHA-256 `d7c92ce915b43e40b0b9c6f08609fc9ababda6a717d99ec16656177449d7b38f`（与旧文件末尾换行不同，解析内容相同）。
- 实际新隔离索引revision `065ddf3297724900b4e9b137a30daf06babd0009`，checksum `89cb785cb2bce75d887941adac942f87396cceeb469fcbcc82dcc6e83ca2ca1e`，核对真实_docs_release与记录数103556；未promote。
- 在新源码及新构建Node服务各重跑同一134输入，逐条目标排名、metadata、原始约束、URL及总数均与9073快照一致（仅revision变化），两入口也逐条一致。上表分数不变。[CSV](2026-12-09-response-field-query-diff-134.csv)保留历史before/after链接检查快照，另列当前索引revision及本次replay相等结论；没有把26057次旧HTML检查冒充本轮全链路重跑。
- 全量Vitest为7882通过、8项既有同身份失败、94跳过；失败项为historical-archives三平台、API版本标题、PR285内容占位、RTM小程序quickstart、SDK catalog序列化、搜索workflow范围判定。与rebase前逐项核对没有新增身份，完整命令仍为失败。

### 字段点击中的未闭合间歇问题

最新构建的8组成功/错误字段搜索卡片点击、刷新和返回，首轮7/8：桌面template-query非200的message在视口外。随后将固定700ms等待改为实际可见状态等待（上限5秒），仍7/8，失败转为桌面template-create非200的message；响应选择、唯一ID及高亮均正确，scrollY保持0超过5秒，刷新和返回正常。失败结果保留，不能用后续通过覆盖。

为定位滚动竞争，保留3次包含scrollTo/scrollIntoView与取消事件的时序探针：均8/8通过（含低开销版本）；另以4倍CPU降速完成8/8、相同桌面序列重复5次完成20/20，均未复现。探针通过尚不能确定故障根因，因此未根据推测修改滚动源码，也不声明该交互无退化。该问题及完整all门禁仍阻止最终验收。原始结果、trace和截图位于rebase任务忽略目录。

## 本地、预览、线上与剩余限制

本地隔离索引、受控API、实际构建及Chrome证据分别绑定上述快照。没有部署、merge或生产索引提升。线上health/search仍缺少可核对的代码/索引版本；旧预览成功或访问超时不能证明当前候选已部署或已接入本轮索引。新预览尚未作为after证据。

PR保持draft。完整all门禁及间歇字段点击定位尚未闭合；Safari/真实触摸、独立人工/API owner与发布决定仍待确认。无退化结论只覆盖记录的冻结目标、筛选及返回窗口，不扩展为全站或线上保证。原始wire、receipt、scope重写、审查及截图均位于忽略目录 `.agent/artifacts/response-field-fix-20261209/` 和rebase任务目录，未提交截图或秘密。
