# v1.3.1　戦闘カメラ

本編の主人公と敵を右に寄せ、幅760px以下では最大14%拡大。画面端まで使う敵には振りかぶりと強攻撃の予兆の余白を確保する。新しい敵を追加する際は `assets/combat-motion.js` の `rightEdge` と接触位置を確認。7Fの錆びた騎士戦をChromeの320・390・1280px幅で検証。スマホ実機は未検証。[変更内容](V130.md)

# 2026-12-13　v1.3.0 公開済み

戦闘モーション、チュートリアル、戦闘エフェクトを v1.3.0 に統合。Node 616件、Python画像8件、生成一致を確認。フォント修正を含む `6a15539` の配信と自動チェック成功を確認。以下は各機能の統合前の記録。スマホ実機での視認性・描画負荷は未検証。

# 2026-12-13　戦闘エフェクトのドット化

`codex/pixel-combat-fx` はチュートリアル修正 `de31e69` から分岐。本編・Dev・研究所の接触、斬撃、奥義、スキル、敵のオーラを更新。判定・音声時計・保存データ・採用原画は維持。[稽古の動画](motion/pixel-fx.mp4) ・ [表現の方針](MOTION_GUIDE.md#接触と反撃のドット表現)。ローカルのみ。PR #50には含めていない。

Node 616件、生成一致、Chromeで本編320px幅のジャスト、Dev全26体の計364場面と接点、研究所320・390・1280px幅の切り替えを確認。次はスマホ実機で高速連撃中の見やすさと描画負荷を確認する。

# 2026-12-13　チュートリアルの入力補正と拍の練習

`codex/tutorial-timing` はモーションPR #50の `44ac9f9` から分岐。ローカルの[本編](../index.html)とDevに反映。PR #50には含めていない。mainへのマージ・公開は保留。

未設定時は16拍の補正を案内する。保存済みの0msと旧補正も引き継ぐ。ガード成功後に説明用の一時停止を挟み、再開後のカウント表示は入力補正を反映する。既存のチュートリアル進行値と中断保存形式を維持。[遊び方](../README.md#設定中断保存チュートリアル)。

Node 611件、生成一致、Chromeの320px幅で測定から2Fまで確認。自動入力での検証のため、次はスマホ実機で音の聞こえ方と押しやすさを確認する。

# 2026-12-13　戦闘モーションを本編に統合

`codex/motion-lab` の[ドラフトPR #50](https://github.com/donald-shrimp/parry-tower/pull/50)で実装。mainへのマージ・本番公開は保留。[本編](../index.html)と[守護者の稽古](../dev.html?floor=5&enemy=guardian&practice=1)で確認できる。Devは既定の1.5拍を選ぶ。別の予告設定と旧描画は比較用に保持。

[採用設定と対応表](MOTION_GUIDE.md) ・ [稽古の動画](motion/combat-keyposes.mp4) ・ [研究所](../motion-lab.html)。主人公と敵全26体にキーポーズを適用。守護者系4体は大上段B+。派生10体は個別の配色と譜面で動きを共用。`slime-motion.json` の13項目が本編と研究所の初期値。研究所での編集は再読込前にJSONで書き出す。判定・音楽・保存形式・工房のデータ・原画は変更していない。

[騎士2体の身長と踏み込み](motion/knight-scale.png)を調整し、Chromeの390px・320px幅でそれぞれジャストパリィまで確認。上の稽古動画はサイズ修正前。

Node 608件、Python画像8件・フォント2件、生成一致を確認。Chromeで本編320px幅のジャスト、Dev全26体の描画と接触、研究所の読み込み・書き出し・初期値を確認。次はスマホ実機で密な連撃の視認性と描画負荷、入力感を確認する。

# v1.2.0 本日の試練と誓約

2026-12-10。デイリーラン・誓約1・新スキル11種をv1.2.0として本番公開済み。配信コミット `f77c3a7ac6b50389d68a63f3e6d1d404cc0aa1d6`、タグ `v1.2.0`。[本番](https://donald-shrimp.github.io/parry-tower/)、[変更内容](./V120.md)、[PR #49](https://github.com/donald-shrimp/parry-tower/pull/49)。

公開候補のNode 567件・画像8件・フォント2件、構文、生成ファイル、ボス戦試算を確認。PR CI、main CI、Pages配信が成功。本番の両HTML、52 JS/CSS、126 PNGとフォントが配信コミットに一致。Chromeの390／1280pxで出撃後の初期装備、本編・試練のセーブ分離、旧制覇記録からの誓約解放、「炉口の火」の発動、中断・再読込を確認。Devの診断と保存分離も確認。[PR CI](https://github.com/donald-shrimp/parry-tower/actions/runs/48333176114)、[main CI](https://github.com/donald-shrimp/parry-tower/actions/runs/48333649734)、[Pages](https://github.com/donald-shrimp/parry-tower/actions/runs/48333647659)。

- 追加セットは「溜めと追撃」「拍の継ぎ目」「技の幅」「熾火の鍛造」「塔貨の投資」。既存4セットと合わせて9日で一巡。新スキル11件は本編とデイリーv2の戦利品・巻物・奇遇に出現し、「先取り」も単体で抽選される。本編ではショップで初期装備用に解放でき、運命の封印・図鑑・行商人の強化にも対応。デイリーv1の抽選候補は既存25件。
- 間合い読みは強撃を弾いた次の反撃に補正し、追刃は反撃本体の表示ダメージを参照。炉口の火は開幕着火、焼き入れはHP被害を炎上で肩代わりする。行商人は黄金の刃の購入前後の補正と商談の余勢を表示する。新規アイコンは20px透過PNG。
- 本編への追加後にNode 567件とゲームエントリ生成一致を確認。旧本編の中断再開から炉口の火の戦利品取得、次戦の着火、間合い読みと追刃の中断再開、本編36種の上限と限界突破を検証。Chromeの390／1280pxでショップ・図鑑、初期装備での着火、中断・再読込を確認。証跡は `.local-only/scratch/verify-main-skills-chrome.cjs`。
- v2の検証はNode 565件・画像8件・ゲームエントリ生成一致。全40階の自動完走、旧版800日分のシード一致を確認。Chromeでは320／390／1280pxで出撃後の初期セット、390pxで購入・次戦の障壁・日付またぎの復帰を確認。Devと `file://` も確認済み。
- v2はJST 2026-12-09開始。開始日と版を保持し、同日の再挑戦も同じ構成。v1の中断や記録を読み継ぎ、v2の自己ベストは `parryTowerDailyResults_v2` で集計する。v2の中断からは保持中の構え、炎上、商談、未解決の譜面の拍数を復元する。

- 本編と本日の試練の見出しは表示用ピクセルフォント。本編の誓約欄は80Fの終刻の王を討伐してから表示し、旧セーブの80F討伐でも解放する。左右で選択し、解放済みの最高段階で▶を無効にする。誓約1は各エリアの7階目が精鋭戦になる。恒久強化を持ち込め、80F後は通常と同じく無限踏破へ進む。難易度は中断と再挑戦に引き継ぐ。<http://127.0.0.1:8026/dev.html> では解放前でも試遊できる。
- 選択段階までの誓約を表示し、効果を累積適用する。段階は `assets/ascension.js` の定義順で増やせる。スキンごとの最高制覇段階を保存し、旧誓約1のスキン配列も読み込む。上の段階は直前の誓約の制覇で解放される。
- 試練は既存7エリアから日替わりで4エリアを選び、10・20・30・40Fにボス、4・8階目に岐路を配置。40F撃破で完走。各版の初期セットを一巡ごとにシードで並べ替え、隣り合う日での重複を避ける。日本時間0時更新。
- デイリーの初期装備は出撃後の1F戦闘画面で表示。以後は一時停止で所持スキルと遺物を確認できる。
- 共通初期値はHP120・基礎攻撃37・初期障壁24、ボス開始時障壁+25。恒久性能・初期装備・封印・スキン性能を持ち込まず、外見と入力補正は各自の設定。戦闘・岐路・戦利品の抽選は日付、階、用途で独立させる。
- 試練の中断は `parryTowerDailyRun_v1` に保存し、日付をまたいでも開始日の構成で再開。日別ベストは踏破階数とJUST率で決め、版ごとに直近30日分を保存。通常の挑戦成績・図鑑・魂の欠片とは独立。
- Chromeの320・390・1280pxでモード選択、キーボード操作、中断の共存、日付更新、前日分の復帰を確認。390pxでは検証用セーブの40Fでパリィから完走して結果をコピー。公開用／Dev診断、`file://`での起動も確認。回帰テストに40階完走と再挑戦、シード、セーブの分離を追加。証跡は `.local-only/scratch/daily-*` と `verify-daily-chrome.cjs`。
- 誓約の切り替えは320・390・1280pxで確認。検証用の誓約2を使い、条件の積み上げ、旧記録からの段階解放、7Fの精鋭の継承、中断再開を確認。証跡は `.local-only/scratch/oath-*` と `verify-oath-picker.cjs`。
- 見出しのフォント、解放前の誓約欄の非表示、解放上限での▶の無効化を同じ3幅で確認。検証用の誓約2でも、誓約1制覇後にのみ選択できることを確認。証跡は `verify-oath-unlock-ui.cjs` と `oath-unlock-*.png`。
- Node 555件、画像8件、フォント2件、生成一致、通常ボスのバランス試算が成功。

# v1.1.0 公開済み（2026-12-06・石と真鍮の塔）

[本番](https://donald-shrimp.github.io/parry-tower/)に公開済み。[PR #48](https://github.com/donald-shrimp/parry-tower/pull/48)、配信コミット `926ca3f2a7fa4aad95068548bd82b609c8c52f93`、タグ v1.1.0。PR CI（47650001207）、main CI（47650203704）、Pages（47650202181）は成功。

本番の本編・DevのHTML、50 JS/CSS、背景・アイコン112点、表示フォント、工房・リンク集が配信コミットとバイト一致。Chromeの390/1280pxで起動、戦闘・一時停止とHP位置、BGMの動作、Dev診断を確認。挑戦終了は320/390/601/1280pxで詳細表示・図鑑・再挑戦などの遷移を確認。

公開済み v1.0.6 の main を土台に、ローカルブランチ ui/stone-and-brass で承認済みの UI を実装。背景8エリア・タイトル背景と透過アイコン103点は assets/pixel-ui/。戦闘は上段のHP、下段の拍とコンボ、足元の奥義7目盛り。一時停止に所持スキル・レリック・挑戦の記録を表示し、稽古中は同画面から終了できる。戦利品・レリック・岐路・イベントのスキルは候補を選んで確定する。確定は既存の報酬と進行処理を呼び、選択中の表示はセーブ項目に含めない。

v1.1.0候補でNode 541件、画像8件、フォント2件、JS構文、生成ファイル照合、ボス戦バランス試算が成功。Chromeの320/390/1280pxでタイトル・戦闘・一時停止、実際のパリィから戦利品確定、保存・再読込・稽古終了、設定・ショップ、Devの全8背景と岐路・行商・遺物交換、file://起動を確認。図鑑の立ち絵26点とレイアウト工房の余白・列数も確認。

遺物画面のPC表示は見出しと所持数の左端を揃え、アイコンとレア度を同じ段に配置。狭い画面は縦並びを保持し、長文時は候補欄だけをスクロールする。Chromeの320〜1440px（添付相当の535/1175pxを含む）で候補確定と満枠交換を確認。証跡は scratch の verify-relic-alignment.cjs と stone-and-brass-review/。

HPバーと戦闘枠は挑戦・稽古中の画面切替で同じ位置を保つ。敵がいない部屋では敵HP欄を空欄扱いにし、稽古相手の切替は戦闘中のみ有効。Chromeの320/390/535/601/1280pxで戦闘、一時停止、設定、報酬、岐路、稽古の画面座標を比較した。証跡は scratch の verify-persistent-hud.cjs と persistent-hud-node.log。

挑戦終了をモックに合わせ、左揃えの細いパネル、到達階と相手、使用スキン・挑戦回数、再挑戦と補助ボタンを配置。獲得した魂の欠片や戦闘記録は「今回の記録」から確認する。レイアウト工房の下段列数0はボタン幅に合わせた自動折り返し。Chromeの320/390/601/1280pxで失敗後の画面、詳細表示、全遷移と工房の設定を確認。証跡は scratch の verify-stone-result.cjs と stone-and-brass-review/。

検証用スクリプト、ログと画像は物理checkoutの .local-only/scratch/ にある。主な変更は [v1.1.0](./V110.md)。

# 現在の状態（2026-11-08・v1.0.6公開済み）

v1.0.6を本番公開済み。PR #47、main統合 `2f6301586002c9810f6fa56e90a5e9207caab2c2`、タグv1.0.6。各エリアの5階目は通常譜面＋既存のボステンポ、6階目から後半アレンジ、10階目は後半アレンジ＋ボステンポ。星界の監視者（65/70階・周回）、75階、80階の両楽章は従来どおり。元のアレンジブランチはマージせず譜面だけを採用。BPM計算・音声クロック・判定・保存形式は維持。

公開候補は全Node537件、画像8件、フォント2件、JS構文/生成一致、バランス試算、diff check成功。旧版固定の検査は配信manifestのbuild参照へ修正。PR CI（42392249247）、main CI（42392422042）、Pages（42392421195）はすべて成功。本番の両HTML、48 JS/CSS、フォント、工房/エディタ、リンク集は統合コミットとバイト一致。実Chromeで18条件の5/6/10階目・周回・保護対象の譜面とBPM、連続再生、pause/resumeを確認。本編/Dev診断、中断復帰と4拍、80FヒヨコDev保存分離、10ツール、file://起動も成功。

証跡は物理checkoutの `.local-only/scratch/` 内の `v106-node.log`、`v106-balance.log`、`v106-live-assets.log`、`v106-live-entries.log`、`v106-live-music.log` と `verify-v106-*.cjs`。公開URLは https://donald-shrimp.github.io/parry-tower/?v=v1.0.6 。公開作業の残りなし。この記録更新は配信後の文書変更で、v1.0.6の配信対象ツリーは上記統合コミット。

本体mainの作業ツリーは `.local-only/worktrees/main`。確認サーバー8018はadopt-stage-scoresのrelease/v1.0.6作業ツリー。元ブランチの8008モックと未コミット試聴修正は保持。仕様は [STAGE_MUSIC_ADOPTION](./STAGE_MUSIC_ADOPTION.md)、利用者向け変更内容は [V106](./V106.md)。

以下は採用時までの記録（「未公開」「別指示」は当時の状態）。

# 現在の作業（2026-11-08・後半譜面の採用）

試聴済みの後半アレンジをmain `0764238` を土台に移植。元の `feat/stage-latter-half-bgm` のゲーム/再生実装はマージせず、譜面と最小の接続だけを実装した。詳細と検証は [STAGE_MUSIC_ADOPTION](./STAGE_MUSIC_ADOPTION.md)。各エリアX6階から後半曲を使い、星界の監視者（65/70階・周回）、75階、80階の両楽章は従来どおり。通常曲、BPM、4拍count-in、入力判定、保存、曲名を維持。

6階からの切替へ修正済み。修正後は関連19テスト、Chromeで18条件の譜面/BPM/連続再生・pause/resume・Dev保存分離・本編開始、生成一致と差分チェックを確認。証跡は物理checkoutのscratch内のarrangement-sixth-tests.log、arrangement-sixth-browser.log。5階目は通常譜面＋既存のボステンポ、6階目から後半譜面、10階目は後半譜面＋ボステンポ。修正前の採用検証は全Node537件、画像8件、フォント2件、バランス試算、譜面ハッシュ比較、実Chrome17条件、pause/resume/チェックポイント、Dev保存分離を確認。ローカルmainへ取り込み済み。GitHubへのpush・本番公開は今回行わない。確認サーバー8018はadopt-stage-scores作業ツリー（mainと同じ採用コミット）、既存8008モックは元ブランチのまま。元ブランチの未コミット試聴修正も保持。

次：ユーザーの追加指示があれば、mainの公開候補を版上げし、CI/Pages/ライブを確認する。公開済みの取り込み元はv1.0.5。以下は以前の実装・公開記録で、途中の「次」は記録当時の状態。

# 継続状態（2026-11-07）

## 現在の状態

ユーザー指定に従い、図鑑の表示を「すべて/all・発見済み/discovered・ボス以外/nonboss・ボス/boss」へ変更し、v1.0.5として公開する。ボスかどうかは元の種類のboss属性で分類し、レアはボス以外、精鋭ボスはボスに含める。発見済みは通常/精鋭どちらかだけの遭遇でも対象。通常と精鋭の同一カード表示、発見数、保存・稽古条件、全体スクロールは維持。旧normal/elite/rareの絞り込み処理を削除した。分類と精鋭のみ遭遇/レアの回帰を追加し、両HTMLの4項目一致も既存テストで確認。公開候補の全Node534件、画像8件、フォント2件、構文/生成一致、バランス試算、diff check成功。Chrome320/390/1280px本編＋390px Devで4項目の完全一致、各分類のカード数、レア2体のボス以外への包含、精鋭のみ遭遇したボスの発見済み表示、発見数維持、スクロール先頭復帰、精鋭ボス/レアの稽古を確認。全体スクロール、本編/Dev診断、中断復帰、10ツール、file://起動も成功。証跡はscratchのv105-node.log、v105-balance.log、verify-codex-four-filters.cjs、codex-boss-filter-390.png。次はPR/main統合、CI/Pages、本番確認。

以下はv1.0.4以前の記録。


v1.0.4を本番公開済み。PR #45、main統合d92698cce81a68c60d7a7c852331e9d7e48788b2、タグv1.0.4。図鑑の見出し・発見数・フィルター・タブを固定する構造を外し、ショップと同じモーダル全体スクロールへ統一。一覧内だけのスクロールを廃止し、再表示/タブ/絞り込み変更で全体を先頭へ戻す。カード表示、発見記録、稽古、保存形式は維持。

検証：全Node533件、画像8件、フォント2件、構文/生成一致、バランス試算、diff check成功。PR CI（42370218382）、main CI（42370339912）、Pages（42370339256）はすべて成功。本番の両HTML・48 JS/CSS・フォント・工房/エディタ・リンク集が統合コミットとバイト一致。Chrome320/390/1280pxの実際のホイール操作で、図鑑とショップの見出しがスクロール量と同じ距離だけ動き、一覧内の二重スクロールがないことを本番でも確認。魔物/スキル、フィルター、再表示、稽古、横はみ出しなしも成功。本編/Dev診断、中断復帰、80FヒヨコDev保存分離、10ツール、file://起動も成功。

証跡はscratchのv104-node.log、v104-balance.log、verify-codex-whole-scroll.cjs、verify-v104-assets.cjs、verify-v104-live-entries.cjs、codex-whole-scroll-390.png。公開作業の残りなし。公開URLは https://donald-shrimp.github.io/parry-tower/?v=v1.0.4 。この追記は配信後の文書記録で、配信対象ツリーは上記main統合コミット。

以下はv1.0.3までの公開/調整記録。


v1.0.3を本番公開済み。PR #44、main統合894f7292a11425b8ffdd8562641db4285520a86b、タグv1.0.3。確定保存版updatedAt 1794041567925（SHA256 ae43a7e69a91d82859e15f86b0d4e8029de1e63585c54d3973d9776133bf7b19）の配置・サイズ・余白・書体をそのまま採用。主操作は単独上段、サブは下段中央寄せ。リザルトは使用スキン＋挑戦回数、最高到達/最高コンボはタイトルのみに表示。アイコン分離、PC結果文中央寄せ、レイアウト工房も含めて配信した。

検証：公開候補の全Node533件、画像8件、フォント2件、構文/生成一致、バランス試算、diff check成功。PR Static checks（42358086694）、main Static checks（42358261265）、Pages（42358260482）はすべて成功。本番の両HTML・48 JS/CSS・フォント・工房/文言エディタ・リンク集がmain統合コミットとバイト一致。Chrome320/390/1280pxで確定値一致・3画面の書体/改行/余白・開始/中断/再開/敗北/再挑戦・リザルト2バッジ/タイトル3バッジを本番でも確認。本編/Dev診断、80FヒヨコDev保存分離、10ツールの起動、本編のfile://起動も成功。実際のユーザー編集ファイルは不変。

証跡：物理checkoutの.local-only/scratch内のv103-node.log、v103-balance.log、verify-v103-assets.cjs、v103-live-verify-final-menu-design.cjs、v103-live-verify-result-current-run.cjs、verify-v103-live-entries.cjs、v103-live-layout-death-390.png。公開作業の残りなし。入口は https://donald-shrimp.github.io/parry-tower/?v=v1.0.3 、ローカル工房は http://127.0.0.1:8017/layout-studio.html 。この公開結果追記は配信後の文書記録であり、配信対象ツリーは上記main統合コミット。

以下のローカル確定版・未公開の記述は公開前の記録。


ユーザーが「今保存したレイアウトデザインで確定」と指定した版を採用済み。updatedAt 1794041567925、SHA256 ae43a7e69a91d82859e15f86b0d4e8029de1e63585c54d3973d9776133bf7b19。サブ書体はタイトル/挑戦終了が通常、一時停止がピクセル。主操作は全画面ピクセル。サブサイズは全画面スマホ13px/PC16px、主操作はスマホのタイトル20px・挑戦終了/一時停止17px、PC全画面25px。保存済みの余白・列数・並びもそのまま採用。実際の編集ファイルはバイト不変で、正規化した保存データと採用設定が完全一致する。リザルトは使用スキン＋挑戦回数、最高到達/最高コンボはタイトルのみに表示。アイコン分離とPC結果文中央寄せも維持する。

確定版の検証：全Node533件、フォント2件、構文/生成一致/diff check成功。Chrome320/390/1280pxで3画面の保存値/書体/改行/余白、つづきから、開始・中断・再開・敗北・再挑戦を確認。工房の編集中/採用中両表示の結果バッジ2個/タイトル3個、書体切り替えも確認。本編/Dev診断、80FヒヨコDev保存分離、8ツール、file://起動も成功。証跡はscratchのlayout-final-design-node.log、verify-final-menu-design.cjs、verify-result-current-run.cjs、verify-final-entries.cjs、adopted-layout-title-390.png、adopted-layout-death-390.png。

現在の実装はローカル確定版。本番はv1.0.2のまま。入口は http://127.0.0.1:8017/ と http://127.0.0.1:8017/layout-studio.html 。レイアウトの追加調整は不要。次に本番公開を依頼されたら、この確定版を土台に版更新と公開検証へ進む。

以下は調整途中の記録。

挑戦終了のバッジから最高到達階・最高コンボを削除し、使用スキンと挑戦回数を残す変更をローカル反映済み。ユーザーの追加指定により挑戦回数は維持。recordsのresult指定を死亡時とショップ復帰時の両方へ適用。タイトルは従来どおり3つの累計記録を表示し、永続記録の更新・保存も維持する。工房の結果見本も同じ表示にし、並べ替え欄の名称は「使用スキン・挑戦回数」とした。既存のrecords設定キー・配置編集データは維持。本番未公開。

検証：新規の結果バッジ回帰と既存スキン購入/ゲームオーバー往復のNode2件、配置/生成の5件、構文/生成一致/diff check成功。Chrome320/390/1280pxの工房で編集中/採用中両方の結果バッジ2個（使用スキン・挑戦回数）・今回の結果文・タイトルの累計記録3個・横はみ出しなしを確認。実ゲームでも死亡→ショップ往復→タイトルで同様の表示、記録55F/900コンボを維持し挑戦回数149→150を確認。証跡はscratchのresult-records-tests.log、verify-result-current-run.cjs、result-current-run-390.png。工房/ローカル本編の再読み込みで反映する。

サブボタンのピクセルフォント化でショップの✦が消える件を修正。タイトル/挑戦終了のショップ・図鑑・稽古のアイコン5箇所をmenu-button-iconのspanへ分離し、絵文字/システム書体を明示。ラベルのピクセルフォントは維持。index/devの両入口と共有CSSに反映し再生成済み。装飾アイコンはaria-hiddenでボタン名の読み上げから除く。

関連Node9件、生成一致/diff check、Chrome320/390/1280pxでアイコン5個とラベルの書体分離、ショップ往復、ショップを主操作にした場合、工房プレビュー、保存済み3画面のサイズ/改行/再開/再挑戦を確認。ショップの✦が実際に見えることも画像で確認。ユーザー編集データは不変。証跡はscratchのverify-menu-icons.cjs、shop-icon-390.png、shop-icon-editor.png、verify-adopted-menu-layout.cjs。本番未公開。工房/ローカル本編の再読み込みで反映。

ユーザーの保存済みレイアウト（updatedAt 1794040490837、SHA256 815405c61d60a471c6287af8b9ca9df10a33a2e35bee8ba20d04fd6ae26d9ac1）をローカル本編へ採用済み。採用スクリプトとエントリー再生成を実行し、列数・余白・サイズ・並びを保存値のまま反映。サブボタンはタイトルのスマホ15px、挑戦終了/一時停止のスマホ13px、PCは全画面16px。ユーザー指定によりサブにもピクセルフォントを適用した。pixelSecondary（初期true）を追加し、工房のボタン欄で主操作と独立して切り替えられる。旧保存/下書きはtrueを補完し、実際の編集ファイルは上書きしていない。サーバー8017は新しいモデルで再起動済み。本番はv1.0.2のまま。

検証：関連Node9件、フォント2件、構文/生成一致/diff check成功。Chrome320/390/1280pxで3画面の保存値一致、メイン/サブのフォント・サイズ・余白、改行/横はみ出しなしを確認。開始・一時停止/再開・中断後のつづきから・敗北後再挑戦も成功。工房のサブ書体切り替えが主操作と独立すること、保存ファイルのバイト不変、採用設定と正規化した保存データの完全一致を確認。証跡はscratchのverify-adopted-menu-layout.cjs、adopted-layout-title-390.png、adopted-layout-death-390.png、adopted-layout-title-1280.png。

次：ローカル本編/工房を再読み込みして採用済みの見た目を確認できる。後続の編集は保存後に同じ採用手順で反映。公開はまだ依頼されていない。

工房の「大きさ・余白」にサブボタンの文字サイズ（10〜24px、初期12px）を追加。3画面それぞれでスマホ/PC別に指定できる。menu-layoutのsecondarySizeを設定・CSS・採用用データ・保存APIへ通し、旧データ/下書きは未設定を12pxへ補完する。ユーザーの保存ファイルは上書きしていない。採用済みの配置値は維持して新項目のみ補完。サーバー8017を新しい検証モデルで再起動する必要があるため、この変更時に再起動済み。

検証：関連Node7件、JS構文/生成一致/diff check成功。別の一時保存先と専用Chromeで3画面×320/390/1280px、スマホ16px/PC20pxの独立設定、主操作サイズの維持、旧保存の読み込み・他設定の維持・保存/再読込を確認。320px/3列/24pxでも横にはみ出さない。証跡はscratchのverify-layout-secondary-size.cjs、layout-secondary-size.png。工房を再読み込みすると新しい入力欄が現れる。本番未公開。

工房のPC幅で挑戦終了の結果文が左へ寄る不具合を修正。共通の段間隔指定でpの横auto marginを打ち消し、max-width:470pxの本文だけ左へ寄っていた（1280pxで編集中41px、採用中57px）。menu-layout.cssで本文枠へalign-self:centerとwidth:100%を指定。Chromeの編集中/採用中両プレビューを320/390/960/1280pxで測定し、結果文・見出し・モーダルの中心が一致、横はみ出しなしを確認。関連Node5件、生成一致、diff check成功。証跡はscratchのverify-layout-result-center.cjsとlayout-result-centered.png。

ユーザーの.local-only/layout-editor/project.jsonは保存済み（修正前後SHA256:53ba37dabb6973f9015a7c197f6339107e5e8b98d0b86e8df2b75bbc0e5de8d3）。下記の「実際の編集ファイルは未作成」は工房作成時の記録。この修正では編集データを変更・本編へ採用していない。再読み込みで修正CSSを読み込める。本番未公開。

最新の作業：レイアウト工房をローカル実装済み。ブランチui/menu-layout-studio、作業ツリーは引き続きshop-upgrade-display。サーバー8017を起動済みで、入口は http://127.0.0.1:8017/layout-studio.html 、実プレイ候補は http://127.0.0.1:8017/ 。今回の依頼は準備まで。本番は下記v1.0.2のまま。

タイトル・挑戦終了・一時停止の3画面に共通のmenu-layoutモデル/DOM適用/CSSと採用設定を導入。主操作を上段単独＋ピクセルフォント、補助操作を下段へ配置し、端数も中央寄せ。タイトルは中断データがあればつづきからを主操作へ変更。既存DOMを移動し、イベント・hidden・disabled・敗北後の入力ロックを維持する。工房では同じindex.html/CSSをスクリプトなしsandboxへ読み込み、主操作・書体・ボタン順・画面の並び/装飾表示・スマホ/PC別の寸法を編集し、320/390/520/960/1280pxで比較する。

編集ファイルは.local-only/layout-editor/project.json、バックアップはproject.backup.json、ブラウザー下書きはparry.menu-layout.draft.v1。実際の編集ファイルは未作成。検証用保存は別の一時フォルダーと専用ブラウザーで行い、既存の文言編集ファイルとプレイヤーの保存を維持。copy/layoutのローカル保存処理をlocal-editor-project.jsへ共通化し、分割されたUTF-8の本文もBuffer結合後に読む。

検証：全Node532件、追加後の関連7件、JS構文、フォント2件、生成一致、diff check成功。Chromeで3画面×320/390/1280px、主操作/書体/並び/表示/サイズ変更、比較、保存/バックアップ/新規ブラウザー復元、JSON入出力/不正データ、画面リセットを確認。実ゲームの開始・中断・再開・新規開始確認、敗北入力ロック・ショップ往復・再挑戦も成功。既存の本編/Dev診断、80FヒヨコDevの保存分離、8ツール、file://起動も成功。採用設定スクリプト欠落時にも初期配置へ退避して戦闘開始できる。証跡はscratchのlayout-node-final.log、verify-layout-studio.cjs、verify-layout-fallback.cjs、layout-studio-desktop.png、layout-studio-mobile.png、layout-game-title-390.png、layout-game-death.png。

次：ユーザーが工房で編集して「保存」後に採用を依頼したら、保存ファイルを確認し、node scripts/adopt-menu-layout.js .local-only/layout-editor/project.json、node scripts/build-game-entries.jsで候補へ反映する。画面追加は今回の3画面の確認後に行う。使い方/契約はMENU_LAYOUT_STUDIO.md、設計判断はDECISIONS.mdを参照。

### 公開済みの状態

v1.0.2を本番公開済み。PR #43、main統合08ce3cb19f762d921f696374caea89abba61006b、タグv1.0.2。ユーザー承認済みのUI文言・岐路バッジ・保存済みB編集内容・C04〜C07・ローカル文言エディタを配信した。共鳴説明は「習得済みスキルに共鳴するスキルを1つ習得。」が最終形。ゲーム仕様と保存形式は維持。

検証：全Node530件、画像8件、フォント2件、構文、生成一致、バランス試算が成功。PRのStatic checks（42352553480）、mainのStatic checks（42352697502）、Pages（42352696798）はすべて成功。ライブの本編/Dev HTML・45 JS/CSS・フォント・文言エディタ・リンク集が統合コミットとバイト一致。新しい「歌」と分離済みview/skillsの文字を表示フォントへ収録（1,232文字、CSSフォント版9）。Chrome320/390/1280pxで保存済み文言・補正後報酬・Lv比較・岐路バッジ・下段削除・横はみ出しなしをローカル/本番で確認。本番でも中断/再読込/4拍復帰、80FヒヨコDevの保存分離、8ツールを確認。file://起動も成功。本番のnetworkidle待ちが一度タイムアウトしたため、load待ちへ変更して再確認し全項目成功。実装変更は不要だった。

証跡：物理checkoutの.local-only/scratch内のv102-node-final.log、v102-balance.log、verify-v102-assets.cjs、verify-v102-live-copy.cjs、verify-v102-live-routes.cjs、verify-v102-live.cjs、v102-live-sanctuary.png。リリース作業の残りはなし。この公開結果の追記は配信後の文書記録であり、v1.0.2の配信対象ツリーは上記main統合コミット。

以下のローカル候補・未公開の記述は各変更作成時の記録。

最新：ユーザー保存済みの .local-only/copy-editor/project.json（updatedAt 1794036754634、SHA256 47bee793eeb4c198e2f9dae9b328d4268e6b8b1242ebdcaa061f11143c2d2d4a）を本編のローカル候補へ採用した。祈り3種と金床/祭器の上下文言、B10の「現在：そのスキルの効果」、B11下段非表示を反映。B10の上段/効果、B12は原文と同じため維持。ユーザー編集ファイルは変更していない。C04〜C07、Aとバッジの既存方針も維持。全Node530件、構文/生成一致/diff check成功。Chrome320/390/1280pxで保存文言・補正後報酬額・他スキルの効果表示・非表示見出しを確認。scratchのuser-copy-node.log、verify-user-copy.cjs、user-copy-sanctuary.pngが証跡。未公開。

後続のユーザー指定により、共鳴の下段から「ランダムに」を削除し「習得済みスキルに共鳴するスキルを1つ習得。」へ修正。保存済み編集データのB01.lowerも同じ内容へ更新（更新前をproject.backup.jsonに保存）。再表示で修正前の文言へ戻らないようupdatedAtも更新。初回採用の上記ハッシュは修正前の記録。抽選や進行は変更しない。

最新のローカル候補：Bの短縮をすべて元に戻し、CはC04〜C07だけ採用。共鳴表示、操作欄、報酬のLv比較、スキン見出し、商人の結果文を復元。Aの短縮・英語小見出し・色バッジ・岐路下段削除は維持。B編集用のcopy-editor.htmlを追加し、上段/下段編集、表示切替、原文比較、数値見本、下書き、JSON入出力、ローカルファイル保存を用意した。編集はゲームへ自動適用しない。

文言エディタ：http://127.0.0.1:8016/copy-editor.html（serve-local.jsを8016で起動済み）。保存先は作業ツリー内の .local-only/copy-editor/project.json、直前版はproject.backup.json。ユーザーが「保存」後に反映を頼んだら、このファイルを読み、本編の対応箇所へ採用する。データを勝手に初期化しない。詳細はCOPY_EDITOR.md。

検証：全Node530件、構文/生成一致、diff check成功。Chrome390/1280pxで編集、段の非表示/復元、保存/再読込、JSON出力/入力、項目リセット、差込値の見本を確認。ブラウザー検証は別の一時フォルダーと専用プロファイルで行い、実際のユーザー編集ファイルは未作成。scratchのcopy-editor-node.log、verify-copy-editor.cjs、copy-editor-desktop.pngが証跡。未公開。

公開中はv1.0.1（PR #42、196f778）。現在はui/route-type-badgesでローカルのUI候補を作成。ユーザー指定により英語小見出しは維持し、岐路カードのSAFE/MYSTERY/DANGER/TRADEを部屋名の横の色付きバッジへ移動した。その他の文言短縮は[棚卸し](./UI_COPY_AUDIT.md)の候補段階。今回のバッジは未公開。Chrome320/390/1280pxの4F/8Fで各バッジ、説明・注意文、経路選択、横はみ出しなしを確認。全Node527件、生成一致/diff checkも成功。scratchのroute-badges-node.log、verify-route-badges.cjsと390pxのスクリーンショットが証跡。

v1.0.0はPR #41（e99c226）で公開済み。ユーザー承認済みの紅蓮処刑変更をv1.0.1として公開する。敵HP35%以下、炎上蓄積×1の追撃、蓄積は維持。スキル説明と版/生成物を同期し、35%境界・連続発動・小瓶との合算・残りHP6を炎で倒す回帰ケースを追加。全Node527件、画像8件、フォント2件、構文/生成一致/バランス試算が成功。Chromeでも通常PARRY後の残りHP6を炎が削り切ることを確認。証跡はscratchのv101-node.log、verify-v101-burn.cjs。低fpsで継続ダメージが遅くなる別件は今回の対象外。

[段階的リファクタリング](./REFACTOR_PLAN.md)の段階0〜5Cを実装・検証し、ユーザーの公開指示に従い [v1.0.0](./V100.md) として統合する。主担当が計画・実装・差分確認を行った。

- ブランチ：ui/route-type-badges（ローカルUI候補）
- 作業ツリー：E:/Development/parry-tower/parry-tower/.local-only/worktrees/shop-upgrade-display
- プレビュー：[本編](http://127.0.0.1:8015/) / [Dev](http://127.0.0.1:8015/dev.html) / [工房](http://127.0.0.1:8015/art-studio.html)
- 配信先：[本編](https://donald-shrimp.github.io/parry-tower/) / [Dev](https://donald-shrimp.github.io/parry-tower/dev.html)。前版は db87a1c（PR #40、v0.9.9）。公開結果は [main の CI と Pages](https://github.com/donald-shrimp/parry-tower/actions?query=branch%3Amain) を参照。

## 完了した範囲

| 範囲 | 現在の境界 |
| --- | --- |
| 音声 | musicが本編/Dev共通の選曲・音色窓口、audio-sessionがContext/バス/先読み/停止を所有 |
| 状態・保存 | run-stateが新規/復元準備、save-storeが全storage IO。codec/正規化は既存モジュール |
| 戦闘 | combat-math/skillsの計算・説明、combat-healthの同期HP/障壁更新。反撃はgame内の名前付き段階 |
| 表示 | shop/codex/rewards/room-viewが表示だけを生成。操作再判定/支払/抽選/保存はgame側 |
| 描画 | character-rendererが描画先の選択。原画・ポーズ・座標変換・読込取消を維持 |
| 操作 | game内のcreateGameControllerに開始/復元/稽古/停止/設定/タイトルと私有の遷移状態を集約。Devも同じ開始/終了を使用 |
| 配信 | scripts/game-assets.jsonを正本に、build-game-entries.jsがHTMLと診断定義を生成。版＋内容hashでキャッシュ更新 |

段階5Bまでの主要commit：da243b8（保存）、20b55df（数式/スキル）、a740057（shop/codex）、661a1f9（health）、61ae6ef（反撃）、ff170ec（報酬）、5bfb729（部屋）、01643b6（設定）、297620b（描画）、276c666（controller）。5CはこのHANDOFFを含むmanifestコミット。

## 検証

全Node525件（39.9秒）、JS59本の構文、生成一致、diff check、耐久36比較とfixtures、バランス試算が成功。画像8件・フォント2件も成功。アート生成物はCRLF/LF差を除いて正本と一致。

各段階で旧版の状態/保存位置/乱数/音声予約/画面/描画を比較した。Chromeでは3幅のメニュー操作、312枚の描画ピクセル一致、本編中断→再開、Dev無保存、工房等8入口、file://起動を確認。詳細とscratch証跡は[比較記録](./REFACTOR_VERIFICATION_2026-11-07.md)。

## 次の一手・注意

1. 実機のスピーカー/Bluetoothで聴感・入力遅延を確認する場合は、v1.0.0の本編・Devで試遊する。
2. 今後JS/CSSを変更したら node scripts/build-game-entries.js で再生成し、--checkと全Nodeを実行する。生成領域を直接編集しない。

進行/演出の組み立て、legacy Canvas描画、通常SE/較正音のレシピはgame内に残る。多数のgetter/setterを渡すだけの物理分離を避けた。検証の任意状態fixture/音声観測の差込はtests/helpersに限定して残す。本番へテスト専用書換えAPIを追加しない。これらのさらなる分離は、その領域を変更する独立作業で扱う。

原画・保存済みポーズ・無関係なユーザーファイルは保持。途中の比較スクリプト/ログは物理checkoutの .local-only/scratch（Git対象外）。過去の公開記録は[HANDOFF履歴](./HANDOFF_HISTORY_2026-11-06.md)。構成は[ARCHITECTURE](./ARCHITECTURE.md)、アート参照は[ART_DEPENDENCIES](./ART_DEPENDENCIES.md)を参照。
