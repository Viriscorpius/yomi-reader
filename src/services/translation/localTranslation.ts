import { db, uid } from "../../db/database";
import { sampleParagraphs } from "../../db/sampleData";
import { TranslationProvider, TranslationResult } from "./types";

const phraseTranslations: Record<string, string> = {
  工場の稼働停止が長引くと: "if factory shutdowns drag on",
  供給が滞りかねない: "the supply could be disrupted",
  微細な加工: "extremely fine processing",
  九州は半導体産業の集積地であり: "Kyushu is a hub for the semiconductor industry",
};

export class LocalTranslationProvider implements TranslationProvider {
  async translate(text: string, source: "ja", target: "en"): Promise<TranslationResult> {
    const cached = await db.translations.where("text").equals(text).first();
    if (cached) {
      return { text, translation: cached.translation, provider: cached.provider };
    }

    const clean = text.trim();
    const paragraph = sampleParagraphs.find((item) => item.text === clean || item.text.includes(clean));
    const translation =
      phraseTranslations[clean] ??
      paragraph?.referenceTranslation ??
      "No local translation is available yet. This provider is ready to be replaced by an online or AI translation service.";

    await db.translations.put({
      id: uid("translation"),
      text,
      sourceLanguage: source,
      targetLanguage: target,
      translation,
      provider: "local-reference",
      createdAt: new Date().toISOString(),
    });

    return { text, translation, provider: "local-reference" };
  }
}

export const translationProvider = new LocalTranslationProvider();
