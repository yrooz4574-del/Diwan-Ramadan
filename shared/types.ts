export interface Question {
  id: number;
  text: string;
  options: string[];
  correctAnswer: string;
}

export interface Episode {
  episodeNumber: number;
  questions: Question[];
}