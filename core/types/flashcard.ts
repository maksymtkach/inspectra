export interface FlashcardFace {
  label: string;
  content: string;
}

export interface Flashcard {
  id: string;
  setId: string;
  faces: FlashcardFace[];
  order: number;
}

export interface FlashcardSet {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  ownerName?: string;
  cards: Flashcard[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateFlashcardSetRequest {
  title: string;
  description?: string;
  cards: { faces: FlashcardFace[] }[];
}

export interface UpdateFlashcardSetRequest {
  title?: string;
  description?: string;
  cards?: { faces: FlashcardFace[] }[];
}
