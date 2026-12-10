"use client";

import { createContext, useContext } from "react";

import type { ClothingStore } from "@/lib/api/clothingStores";

export const ClothingStoreContext = createContext<{ store: ClothingStore | null; reload: () => void }>({
  store: null,
  reload: () => {},
});

export const useClothingStore = () => useContext(ClothingStoreContext);
