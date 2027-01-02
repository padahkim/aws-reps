[한국어](README.md) · **日本語**

# aws-reps · 設定を変えて結果を確かめる AWS 演習

公演が終わり、サーバーを削除したところ、払い戻し窓口で購入履歴を検索できなくなりました。**サーバーを削除してもデータベースを使い続けるには、どの設定を変えればよいでしょうか。** 設定を変えてもう一度削除すると、残るリソースも窓口の応答も変わります。

[CloudFormation を試す](https://aws-reps.vercel.app/labs/saa-13-stack)（大きな画面を推奨） · [スマホで IAM のリクエストを審査する](https://aws-reps.vercel.app/labs/saa-02-gate) · [ホーム](https://aws-reps.vercel.app/)（リンク先はいずれも韓国語）

![CloudFormation の最初の場面。スタックを削除するとサーバーと DB が消え、払い戻し窓口で検索に失敗する](docs/screenshots/saa-stack.png)

AWS を初めて学ぶ開発者向けのシミュレーションです。最初に表示されるコースは **SAA-C03（Solutions Architect – Associate）** です。AWS アカウントがなくても、ブラウザー上で障害を再現し、別の設計を試せます。

## どんな判断を練習できるか

| SAA のセクション | 演習内容 |
| --- | --- |
| [1 · VPC](https://aws-reps.vercel.app/labs/saa-01-path) | リクエストがどこで止まるかを調べ、経路やファイアウォールのルールを修正します。図解カードでネットワークの接続方法を比較します。 |
| [2 · IAM と複数のアカウント](https://aws-reps.vercel.app/labs/saa-02-gate) | 7 日間、入館審査官としてポリシーから判断の根拠を探し、27 件のリクエストを処理します。 |
| [13 · CloudFormation](https://aws-reps.vercel.app/labs/saa-13-stack) | 7 つの演習でリソースの保持、デプロイ失敗時の復旧、設定のずれなどを扱います。その他の概念は図で確認できます。 |

ホームには演習が 11 件（大画面向け 7 件、スマホでも使える図解・演習 3 件、VPC カード 1 セット）と、通勤中に取り組めるセクション別の復習が 3 件あります。[まとめて復習](https://aws-reps.vercel.app/labs/saa-review)では、学習を始めたセクションから復習の時期が来た問題を取り出し、順不同で出題します。

![ホームのコース選択、通勤中の復習、セクション別の演習一覧](docs/screenshots/home.png)

[DVA-C03](https://aws-reps.vercel.app/?track=dva) は IAM、S3、Lambda、Cognito の全 4 章、[AWS 基礎](https://aws-reps.vercel.app/?track=foundation)は両コース共通の入門編で全 1 章です。本文の内容をカードで思い出し、小テストで理解を確かめます。章末クイズで間違えた問題は復習ノートで解き直せます。

掲載内容は[コース設定](content/tracks.ts)、[演習一覧](content/labs.ts)、[章の登録情報](content/registry.ts)で管理しています。

## 選択を誤ったときに何を見せるか

複数の教材や[他の学習ツールの事例](docs/references/saa-learning/README.md)を参考に、学習科学の原則に沿って内容を組み直しました。払い戻し窓口の例では、次の順に進みます。

1. **予測して観察する。** 複数のリソースをまとめて管理するスタックを削除する前に、何が残るかを予測します。実行後に図とイベント履歴を見比べ、予測と違ったところを探します。
2. **見落とした条件に気づく。** スタックの削除を防げば DB は残りますが、サーバーの料金もかかり続けます。コピーだけ残しても、すぐには購入履歴を検索できません。同じ場面で設定を変え、両方の条件を満たす方法を探ります。
3. **思い出して別の場面に応用する。** 表を隠して、ポリシーごとに何が残るかを思い出します。すでに払い戻しが終わった公演ならどうするか、改めて判断します。復習でも、条件が一つ変わると答えが変わる理由を考えます。

初めて受験する人も学んだ内容だけで解けるように、試験で問われるポイントは解説で紹介します。[セクション制作ガイド](docs/SAA_SECTION_GUIDE.md)には誤答後の動作やヒントの確認方法をまとめています。

## 実装と検証

| 技術・設計 | 採用した理由 |
| --- | --- |
| Next.js App Router の静的エクスポート | ビルド時にページを生成し、ブラウザーでシミュレーションを実行します。サービスワーカーがオフラインで必要なファイルを事前に保存します。 |
| React · TypeScript · MDX | 各章の本文に操作できる要素を組み込めます。独立した HTML の演習は iframe に読み込み、スタイルや実行状態を演習ごとに分離します。 |
| localStorage と純粋関数 | ログインせずに始められます。復習日や進捗の計算をブラウザーから切り離し、日付をまたぐケースも回帰テストで確認します。 |
| [教材の仕様](content/schema.ts)と[検証スクリプト](scripts/validate-content.ts) | 型だけでは検出しにくい参照先や問題データの誤りをビルド前に検出します。 |

サービスの挙動や数値は AWS 公式ドキュメントと照合します。[セクション別の調査資料](docs/saa-research/)と[確認記録](docs/VERIFIED_FACTS.md)に出典を残し、演習用に簡略化した挙動や架空の値は画面上で明示します。

現在は **Vercel** で静的ファイルを配信しています。ログイン機能やバックエンドはなく、学習記録は利用中のブラウザーにだけ保存されます。端末間の同期には対応していません。[AWS への移行](https://github.com/padahkim/aws-reps/issues/16)、[ログイン](https://github.com/padahkim/aws-reps/issues/17)、[学習記録のサーバー保存](https://github.com/padahkim/aws-reps/issues/18)は計画段階です。

## 開発

Node.js 24（[.nvmrc](.nvmrc)）と npm を使います。

```sh
npm ci
npm run dev    # http://localhost:3000
npm run build  # out/
```

[CI の verify](.github/workflows/ci.yml) は main 向けの PR と main へのプッシュ時に以下を実行します。デプロイ用のビルドは Vercel のプレビューで確認します。

```sh
npm run typecheck
npm run validate
npm run validate:test
npm run progress:test
npm run sw:test
npm run ja:test
```

順に、型、教材と翻訳辞書、検証スクリプトの回帰、進捗と復習、オフライン保存の対象、日本語版のテキスト抽出と公開条件を確認します。

[アーキテクチャ](docs/ARCHITECTURE.md) · [ドキュメント一覧](docs/README.md) · [作業ルール](AGENTS.md)
