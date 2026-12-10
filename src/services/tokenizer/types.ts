import { Token } from "../../types/domain";

export interface TokenizerProvider {
  tokenize(text: string, documentId: string): Promise<Token[]>;
}
