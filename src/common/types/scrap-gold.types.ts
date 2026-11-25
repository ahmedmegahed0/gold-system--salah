export interface BuyScrapDto {
  karat: 18 | 21 | 24;
  weight: number;
}

export interface UpdateScrapDto {
  karat: 18 | 21 | 24;
  newWeight: number;
}

export interface ScrapGold {
  _id?: string;
  id?: string;
  karat: 18 | 21 | 24;
  totalWeight: number;
  createdAt?: string;
  updatedAt?: string;
}
