export interface TranslationResult {
  text: string;
  translation: string;
  provider: string;
}

export interface TranslationProvider {
  translate(text: string, source: "ja", target: "en"): Promise<TranslationResult>;
}
