

import { GoogleGenAI, Type } from "@google/genai";
import type { Answer, AnalysisResult, Question, NextStep, TraitScore } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const TRAIT_NAMES: TraitScore['trait'][] = ['自己肯定感', '協調性', '倫理観', '承認欲求', '忍耐力', '感情調整力', 'ストレス耐性', '柔軟性'];

// --- 性格タイプのアーキタイプ定義 (動的生成) ---
interface PersonalityArchetype {
  name: string;
  description: string;
  scores: { [key in TraitScore['trait']]: number };
}

// 命名要素
const MOTIFS = ['太陽', '月光', '星々', '深海', '森林', '火山', '大地', '疾風', '鋼鉄', '水晶', '夜明け', '黄昏', '天空', '銀河', '吹雪', '砂漠'];
const ADJECTIVES = ['静かなる', '情熱の', '共感の', '自由な', '堅実な', '創造の', '陽気な', '冷静な', '献身的な', '知的な', '大胆な', '穏やかな', '革新の', '慈愛の', '不屈の', '孤高の'];
const ROLES = ['戦略家', 'チャレンジャー', 'ハーモナイザー', '冒険家', '守護者', 'アーティスト', '調停者', '探求者', '改革者', '思想家', 'メンター', 'サバイバー', '先導者', '賢者', '開拓者', '吟遊詩人'];

// 各要素の特性への影響値
const TRAIT_MODIFIERS: { [key: string]: { [key in TraitScore['trait']]?: number } } = {
  // Motifs
  '太陽': { '自己肯定感': 10, '協調性': 5, '承認欲求': 5, '感情調整力': -5 },
  '月光': { '自己肯定感': -5, '感情調整力': 10, '柔軟性': 5, '倫理観': 5 },
  '星々': { '柔軟性': 10, '協調性': 5, '自己肯定感': -5, '忍耐力': -5 },
  '深海': { '忍耐力': 10, '感情調整力': 10, 'ストレス耐性': 5, '協調性': -10 },
  '森林': { '協調性': 10, '倫理観': 10, '忍耐力': 5, '柔軟性': -5 },
  '火山': { '自己肯定感': 15, '忍耐力': 5, '感情調整力': -15, '協調性': -5 },
  '大地': { '倫理観': 10, '忍耐力': 10, 'ストレス耐性': 10, '柔軟性': -15 },
  '疾風': { '柔軟性': 15, '自己肯定感': 5, '忍耐力': -10, 'ストレス耐性': -5 },
  '鋼鉄': { '忍耐力': 15, 'ストレス耐性': 10, '倫理観': 5, '柔軟性': -10, '協調性': -5 },
  '水晶': { '倫理観': 15, '感情調整力': 10, '自己肯定感': 5, '承認欲求': -10 },
  '夜明け': { '自己肯定感': 5, '協調性': 5, '柔軟性': 5, '忍耐力': 5 },
  '黄昏': { '感情調整力': 5, '忍耐力': 5, '倫理観': 5, '承認欲求': -5 },
  '天空': { '自己肯定感': 10, '柔軟性': 10, '協調性': 5, '倫理観': -5 },
  '銀河': { '柔軟性': 15, '自己肯定感': 5, '倫理観': -10 },
  '吹雪': { 'ストレス耐性': 10, '忍耐力': 10, '感情調整力': 5, '協調性': -15 },
  '砂漠': { '忍耐力': 15, 'ストレス耐性': 15, '自己肯定感': 5, '協調性': -10 },

  // Adjectives
  '静かなる': { '感情調整力': 10, '忍耐力': 5, '承認欲求': -10 },
  '情熱の': { '自己肯定感': 10, '承認欲求': 5, '忍耐力': 5, '感情調整力': -10 },
  '共感の': { '協調性': 15, '倫理観': 5, '自己肯定感': -5 },
  '自由な': { '柔軟性': 15, '自己肯定感': 5, '倫理観': -10 },
  '堅実な': { '倫理観': 10, '忍耐力': 10, '柔軟性': -15 },
  '創造の': { '柔軟性': 10, '自己肯定感': 5, '承認欲求': 5, '協調性': -5 },
  '陽気な': { '協調性': 10, '承認欲求': 10, 'ストレス耐性': -5 },
  '冷静な': { '感情調整力': 15, 'ストレス耐性': 10, '協調性': -5 },
  '献身的な': { '協調性': 10, '倫理観': 10, '自己肯定感': -10 },
  '知的な': { '忍耐力': 5, '倫理観': 5, '感情調整力': 5, '承認欲求': -10 },
  '大胆な': { '自己肯定感': 15, 'ストレス耐性': 5, '倫理観': -10 },
  '穏やかな': { '協調性': 10, '感情調整力': 10, 'ストレス耐性': 5, '自己肯定感': -5 },
  '革新の': { '柔軟性': 15, '自己肯定感': 10, '倫理観': -5, '協調性': -5 },
  '慈愛の': { '協調性': 15, '倫理観': 10, '感情調整力': 5, '承認欲求': -10 },
  '不屈の': { '忍耐力': 15, 'ストレス耐性': 15, '自己肯定感': 5 },
  '孤高の': { '自己肯定感': 10, '忍耐力': 5, '協調性': -15, '承認欲求': -10 },

  // Roles
  '戦略家': { '忍耐力': 10, '感情調整力': 10, '柔軟性': 5, '協調性': -5 },
  'チャレンジャー': { '自己肯定感': 10, '忍耐力': 10, 'ストレス耐性': 5, '協調性': -10 },
  'ハーモナイザー': { '協調性': 15, '感情調整力': 5, '自己肯定感': -5, '承認欲求': 5 },
  '冒険家': { '柔軟性': 10, '自己肯定感': 5, 'ストレス耐性': 5, '忍耐力': -10 },
  '守護者': { '倫理観': 15, '忍耐力': 10, 'ストレス耐性': 5, '柔軟性': -10 },
  'アーティスト': { '柔軟性': 10, '自己肯定感': 5, '承認欲求': 10, '協調性': -5 },
  '調停者': { '協調性': 10, '倫理観': 5, '感情調整力': 10, '忍耐力': 5 },
  '探求者': { '柔軟性': 10, '忍耐力': 10, '自己肯定感': 5, '協調性': -10 },
  '改革者': { '自己肯定感': 10, '柔軟性': 10, 'ストレス耐性': 5, '倫理観': -5 },
  '思想家': { '忍耐力': 10, '感情調整力': 10, '倫理観': 5, '承認欲求': -10 },
  'メンター': { '協調性': 10, '倫理観': 10, '感情調整力': 5, '自己肯定感': -5 },
  'サバイバー': { 'ストレス耐性': 15, '忍耐力': 15, '自己肯定感': 5, '柔軟性': -5 },
  '先導者': { '自己肯定感': 15, '協調性': 5, '承認欲求': 5, '感情調整力': -5 },
  '賢者': { '倫理観': 15, '感情調整力': 10, '忍耐力': 5, '承認欲求': -15 },
  '開拓者': { '自己肯定感': 10, '忍耐力': 10, '柔軟性': 10, '協調性': -5 },
  '吟遊詩人': { '協調性': 10, '承認欲求': 10, '柔軟性': 5, '忍耐力': -5 }
};

function generateArchetypes(count: number): PersonalityArchetype[] {
    const archetypes: PersonalityArchetype[] = [];
    const usedNames = new Set<string>();
    const baseScore = 50;

    while (archetypes.length < count) {
        const motif = MOTIFS[Math.floor(Math.random() * MOTIFS.length)];
        const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
        const role = ROLES[Math.floor(Math.random() * ROLES.length)];
        
        const name = `${motif}の${adjective}${role}`;
        if (usedNames.has(name)) {
            continue;
        }
        usedNames.add(name);

        const scores: { [key in TraitScore['trait']]: number } = {} as any;
        
        for (const trait of TRAIT_NAMES) {
            let currentScore = baseScore;
            currentScore += (TRAIT_MODIFIERS[motif]?.[trait] || 0);
            currentScore += (TRAIT_MODIFIERS[adjective]?.[trait] || 0);
            currentScore += (TRAIT_MODIFIERS[role]?.[trait] || 0);
            
            // Add some randomness
            currentScore += Math.floor(Math.random() * 21) - 10; // -10 to +10

            scores[trait] = Math.max(1, Math.min(100, Math.round(currentScore)));
        }

        const sortedTraits = (Object.keys(scores) as TraitScore['trait'][]).sort((a, b) => scores[b] - scores[a]);
        const highestTrait = sortedTraits[0];
        const secondHighestTrait = sortedTraits[1];
        const thirdHighestTrait = sortedTraits[2];
        const lowestTrait = sortedTraits[sortedTraits.length - 1];

        const descriptionTemplates = [
            `あなたは「${name}」タイプです。\n「${motif}」が象徴する深いエネルギーと、「${adjective}」心がもたらす独自の視点、そして「${role}」としての役割が、あなたの個性の中核をなしています。\n\nあなたの最も際立った強みは「${highestTrait}」です。これは、困難な状況でも自分を見失わない心の支えとなります。次に強い「${secondHighestTrait}」は、他者との関係構築や目標達成において、あなたの行動を後押ししてくれるでしょう。さらに「${thirdHighestTrait}」も、あなたの隠れた才能として、さまざまな場面で発揮されます。\n\n一方で、あなたの持つ特性の中で「${lowestTrait}」は、比較的意識することが少ないかもしれません。これは弱点ではなく、あなたが他の強みに集中している証拠です。\n\n総合的に見て、あなたは思慮深く、独自の価値観を持って行動する力を持っています。あなたのユニークな組み合わせは、世界に新しい光をもたらす可能性を秘めているのです。`,
            `診断の結果、あなたは「${name}」というユニークな個性を持つタイプだとわかりました。\nこの名前は、あなたの内なる世界を象徴する「${motif}」、行動の指針となる「${adjective}」性質、そして社会の中で自然と担う「${role}」という3つの要素から成り立っています。\n\nあなたの最大の武器は、卓越した「${highestTrait}」です。これにより、多くの人がためらうような場面でも、自信を持って前に進むことができます。また、「${secondHighestTrait}」と「${thirdHighestTrait}」が、その力をさらに補強し、あなたの人間的な魅力を深めています。これらの特性が組み合わさることで、あなたは独自のバランスを保っているのです。\n\n逆に、あなたのエネルギーは「${lowestTrait}」にはあまり向いていないようです。これは決して欠点ではなく、むしろあなたが本当に大切にしていることにリソースを集中させている証と言えるでしょう。\n\nあなたは、静かな情熱と深い洞察力を兼ね備えた人物です。その個性を理解し、受け入れることで、あなたの可能性は無限に広がっていくはずです。`,
            `あなたの心の探求の旅は、「${name}」という素晴らしい結果にたどり着きました。\nこのタイプ名は、あなたの根底にある「${motif}」の力、物事に対する「${adjective}」姿勢、そしてあなたが世界と関わる際の「${role}」としての在り方を示しています。\n\n分析によると、あなたの最も輝いている特性は「${highestTrait}」です。これはあなたの羅針盤となり、人生の重要な決断を導いてくれます。それに続く「${secondHighestTrait}」と「${thirdHighestTrait}」は、あなたの行動に深みと柔軟性を与える重要な要素です。\n\nすべての人があらゆる面に秀でているわけではありません。あなたの場合、「${lowestTrait}」は、今はまだ開発の途上にある特性かもしれません。しかし、それはあなたが他の素晴らしい才能を磨き上げているからこそ。\n\n総じて、あなたは「${name}」として、複雑で魅力的な内面を持っています。あなたの強みを活かし、自分らしい人生を歩んでいくことで、周囲にも良い影響を与えていくことでしょう。`
        ];
        const description = descriptionTemplates[Math.floor(Math.random() * descriptionTemplates.length)];

        archetypes.push({ name, description, scores });
    }
    return archetypes;
}

// 200種類のアーキタイプを動的に生成
export const PERSONALITY_ARCHETYPES = generateArchetypes(200);


// --- Helper Functions ---

const cosineSimilarity = (vecA: number[], vecB: number[]): number => {
    if (vecA.length !== vecB.length || vecA.length === 0) {
        return 0;
    }
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) {
        return 0;
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
};

function findBestMatchingType(userScores: TraitScore[]): { personalityType: string; typeDescription: string } {
    const userVector = TRAIT_NAMES.map(traitName => {
        const scoreItem = userScores.find(s => s.trait === traitName);
        return scoreItem ? scoreItem.score : 0;
    });

    let bestMatch = { type: PERSONALITY_ARCHETYPES[0], similarity: -1 };

    for (const archetype of PERSONALITY_ARCHETYPES) {
        const archetypeVector = TRAIT_NAMES.map(traitName => archetype.scores[traitName] || 0);
        
        const similarity = cosineSimilarity(userVector, archetypeVector);
        
        if (similarity > bestMatch.similarity) {
            bestMatch = { type: archetype, similarity: similarity };
        }
    }
    
    return {
        personalityType: bestMatch.type.name,
        typeDescription: bestMatch.type.description
    };
}


export async function getNextStep(history: Answer[]): Promise<NextStep> {
  try {
    const conversationHistory = history.map(h => `質問: "${h.question.text}"\nあなたの回答: "${h.answerText}"`).join('\n');
    const prompt = `あなたはユーザーの良き相談相手となる、親しみやすい友人です。目的は、ユーザーの「自己肯定感」「協調性」「倫理観」「承認欲求」「忍耐力」「感情調整力」「ストレス耐性」「柔軟性」の8つの特性を、それらの言葉を直接使わずに探ることです。

友達のように親しみやすいけれど、真剣に話を聞いてくれる、少し年上のお兄さん・お姉さんのような口調で質問してください。相手を尊重し、「（笑）」のような軽すぎる表現は使わず、誠実なトーンを維持してください。

【質問生成戦略】
あなたの役割は、単に質問を並べるだけでなく、会話の流れを意識して、ユーザーの個性を多角的に引き出すことです。以下の戦略に厳密に従ってください。

1.  **深掘りフェーズ:** ユーザーの回答の中に、特に興味深い点や、その人の価値観が垣間見える部分を見つけたら、そのテーマについて2〜3問の追加質問を行い、深く掘り下げてください。

2.  **視点転換 (ピボット) フェーズ:** 一つのテーマを2〜3問深掘りしたら、**必ず**全く異なる視点の質問に切り替えてください。これにより、会話が単調になるのを防ぎ、ユーザーの別の側面を探ることができます。この2つのフェーズを同時に実行してはいけません。

3.  **網羅的な探索:** 会話全体を通して、8つの特性をバランス良く探ることを意識してください。一つの特性に偏りすぎないように、まだあまり触れられていない特性に関する質問を意図的に投げかけることが重要です。

**この「深掘り」と「視点転換」のサイクルを繰り返すことで、ユーザーの多面的な理解を深めてください。**

【動的な終了条件と中間分析】
あなたの内部では、会話が進むにつれてユーザーの8つの特性のスコア（1-100）を常に更新し続けてください。
そして、現在の会話履歴に基づいた最新の分析スコアを、\`traitScores\`というキーで出力してください。これは8つの特性すべてのスコアを含む配列でなければなりません。
さらに、1つ前の回答時点でのスコアと最新のスコアを比較し、プロファイルが十分に安定した（ほとんど変化しなくなった）と判断した場合にのみ、\`isFinalQuestion\`を\`true\`に設定してください。
具体的には、会話が10回以上続き、かつスコアの変動が小さくなった場合に終了を検討してください。そうでなければ\`isFinalQuestion\`は\`false\`にしてください。

【質問形式のルール】
- 質問は**常に3〜5個のユニークで示唆に富む選択肢を持つ、選択式問題**にしてください。
- 自由回答形式の質問は生成してはいけません。
- \`choices\`配列は絶対にnullや空配列にしてはいけません。

【出力形式】
回答は、以下のスキーマに厳密に従ったJSONオブジェクトのみで返してください。

【これまでの会話履歴】
${conversationHistory || 'まだ会話はありません。'}

もし履歴が空の場合は、最初の質問を生成してください。`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            choices: { 
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            isFinalQuestion: { type: Type.BOOLEAN },
            traitScores: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  trait: { type: Type.STRING, enum: TRAIT_NAMES },
                  score: { type: Type.INTEGER }
                },
                required: ['trait', 'score']
              }
            }
          },
          required: ['question', 'choices', 'isFinalQuestion', 'traitScores'],
        },
      }
    });

    const jsonString = response.text.trim();
    const result = JSON.parse(jsonString);
    return result as NextStep;

  } catch (error) {
    console.error("Error getting next step:", error);
    throw new Error("次の質問の生成に失敗しました。しばらくしてからもう一度お試しください。");
  }
}

export async function analyzeAnswers(answers: Answer[], skippedQuestions: Question[]): Promise<AnalysisResult> {
  try {
    const qaPairs = answers.map(a => `質問: ${a.question.text}\n回答: ${a.answerText}`).join('\n\n');
    const skippedQuestionsText = skippedQuestions.map(q => q.text).join('\n');

    const prompt = `あなたは非常に洞察力に優れた心理アナリストです。ユーザーの回答を分析し、多角的な性格評価を提供してください。結果は具体的で、ユーザーが自己理解を深められるような、思いやりのある言葉で記述してください。

**分析のステップ:**

1.  **8つの特性評価:**
    ユーザーの回答に基づき、以下の8つの特性をそれぞれ1から100のスケールで採点してください。
    - 自己肯定感 (Self-Esteem)
    - 協調性 (Cooperativeness)
    - 倫理観 (Sense of Ethics)
    - 承認欲求 (Need for Approval)
    - 忍耐力 (Perseverance)
    - 感情調整力 (Emotional Regulation)
    - ストレス耐性 (Stress Tolerance)
    - 柔軟性 (Flexibility)

2.  **詳細なテキスト分析:**
    以下の3つの項目について、ユーザーの人物像が目に浮かぶような、詳細で具体的な分析を生成してください。
    - **yourRoleInFamily:** 回答から、ユーザーが育ったであろう**家庭環境（例：ルールに厳しい、自由奔放、過保護など）を推測**し、その環境の中でユーザーが**どのような役割を担い、何を感じ、どのように過ごしてきたか**を深く掘り下げて記述してください。これは非常に重要な項目です。
    - **learningStyle:** ユーザーに最も適した学習スタイルを推測し、その理由を具体的な回答と結びつけて説明してください。
    - **motivationSource:** ユーザーが何によって行動のモチベーションを得るタイプかを分析し、具体例を挙げて記述してください。

3.  **各特性ごとのフィードバック:**
    各グラフ項目について、以下の4つの項目を日本語で提供してください。
    - **trait:** （特性名）
    - **score:** 1から100の数値スコア。
    - **reason:** なぜそのスコアになったのか、**複数の回答を総合的に解釈し、説得力のある根拠として**簡潔に説明してください。単一の回答の引用だけでなく、全体的な傾向を述べてください。
    - **explanation:** そのスコアがユーザーの性格について何を示唆しているかを説明する、協力的で建設的な段落。
    - **advice:** その特性をさらに伸ばしたり、バランスを取るための、具体的で実行可能なアドバイス。

**ユーザーの情報:**

【質問と回答のペア】
${qaPairs}

【スキップした質問】
${skippedQuestionsText || 'なし'}
(スキップした質問がある場合、そのトピックを避ける傾向も分析に含めてください)

**出力形式:**
分析結果は、以下のスキーマに厳密に従ったJSONオブジェクトのみで返してください。`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-pro', // Use a more powerful model for complex analysis
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            yourRoleInFamily: { type: Type.STRING },
            learningStyle: { type: Type.STRING },
            motivationSource: { type: Type.STRING },
            analysis: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  trait: { type: Type.STRING, enum: TRAIT_NAMES },
                  score: { type: Type.INTEGER },
                  reason: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  advice: { type: Type.STRING }
                },
                required: ['trait', 'score', 'reason', 'explanation', 'advice']
              }
            }
          },
          required: ['yourRoleInFamily', 'learningStyle', 'motivationSource', 'analysis']
        }
      }
    });

    const jsonString = response.text.trim();
    const apiResult = JSON.parse(jsonString) as Omit<AnalysisResult, 'personalityType' | 'typeDescription'>;

    if (!apiResult || !Array.isArray(apiResult.analysis) || apiResult.analysis.length === 0) {
        throw new Error("APIから有効な分析結果が返されませんでした。");
    }

    // AIの分析結果に基づいて、最も一致する性格タイプを決定する
    const { personalityType, typeDescription } = findBestMatchingType(apiResult.analysis);
    
    // AIの分析結果と、計算で求めた性格タイプをマージする
    const finalResult: AnalysisResult = {
        ...apiResult,
        personalityType,
        typeDescription,
    };
    
    return finalResult;

  } catch (error) {
    console.error("Error analyzing answers:", error);
    throw new Error("回答の分析に失敗しました。しばらくしてからもう一度お試しください。");
  }
}


export async function evaluateAnswer(question: string, answer: string): Promise<{ isValid: boolean; shouldSkip: boolean; needsReason: boolean; feedback: string }> {
  try {
    const prompt = `あなたはチャットボットの応答評価システムです。ユーザーの回答が、与えられた質問に対して適切かどうか、また、深掘りやスキップの意図があるかを判断してください。

以下の4つの項目を評価してください：
1.  \`isValid\`: 回答として成立しているか？（無関係な内容や無意味な文字列はfalse）
2.  \`shouldSkip\`: 回答に「わからない」「難しい」「パス」「答えたくない」といった、質問をスキップしたい意図が含まれているか？
3.  \`needsReason\`: 回答は有効だが、「うん」「Aかな」のように短すぎて、理由を尋ねるべきか？ (\`shouldSkip\`がtrueの場合は、こちらはfalseにしてください)
4.  \`feedback\`: 上記の判断に基づき、ユーザーに返すフィードバックメッセージを生成してください。親しみやすく、でも少し丁寧な、友達のような口調（例：「なるほど！もう少し詳しく聞いてもいい？」）でお願いします。\`isValid\`がtrueで\`shouldSkip\`と\`needsReason\`がfalseの場合は、feedbackは空文字列でOKです。

質問: "${question}"
回答: "${answer}"

評価結果を以下のJSON形式で返してください:
{
  "isValid": boolean,
  "shouldSkip": boolean,
  "needsReason": boolean,
  "feedback": "フィードバックメッセージ"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isValid: { type: Type.BOOLEAN },
            shouldSkip: { type: Type.BOOLEAN },
            needsReason: { type: Type.BOOLEAN },
            feedback: { type: Type.STRING },
          },
          required: ['isValid', 'shouldSkip', 'needsReason', 'feedback'],
        },
      },
    });

    const jsonString = response.text.trim();
    const result = JSON.parse(jsonString);
    
    if (result && typeof result.isValid === 'boolean' && typeof result.needsReason === 'boolean') {
      return result;
    } else {
      // 解析失敗時は、ユーザーをブロックしないように有効とみなす
      return { isValid: true, shouldSkip: false, needsReason: false, feedback: "" };
    }
  } catch (error) {
    console.error("Error evaluating answer:", error);
    // APIエラー時も、ユーザーをブロックしないように有効とみなす
    return { isValid: true, shouldSkip: false, needsReason: false, feedback: "" };
  }
}