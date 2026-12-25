export type IngredientRow = {
  sku: string;
  name: string;
  category: string;
  quantity: string;
  unit: string;
  minimum: string;
  dailyUse: string;
  days: string;
  status: "Critical" | "Low" | "Normal";
  updated: string;
  supplier: string;
  price: string;
};

export const ingredients: IngredientRow[] = [
  {
    sku: "ING-002",
    name: "Fresh Milk",
    category: "Dairy",
    quantity: "8",
    unit: "L",
    minimum: "15",
    dailyUse: "6",
    days: "1.3",
    status: "Critical",
    updated: "24 Dec 2026",
    supplier: "Dairy Segar Bandung",
    price: "Rp19.000",
  },
  {
    sku: "ING-006",
    name: "Fresh Cream",
    category: "Dairy",
    quantity: "2",
    unit: "L",
    minimum: "4",
    dailyUse: "1.2",
    days: "1.7",
    status: "Critical",
    updated: "24 Dec 2026",
    supplier: "Dairy Segar Bandung",
    price: "Rp78.000",
  },
  {
    sku: "ING-004",
    name: "Chocolate Powder",
    category: "Powders",
    quantity: "1.2",
    unit: "kg",
    minimum: "2",
    dailyUse: "0.3",
    days: "4.0",
    status: "Low",
    updated: "23 Dec 2026",
    supplier: "Cokelat Jawa Supply",
    price: "Rp95.000",
  },
  {
    sku: "ING-008",
    name: "Caramel Syrup",
    category: "Sweeteners & Syrups",
    quantity: "1.5",
    unit: "btl",
    minimum: "2",
    dailyUse: "0.25",
    days: "6.0",
    status: "Low",
    updated: "23 Dec 2026",
    supplier: "Sari Aroma Syrup",
    price: "Rp115.000",
  },
  {
    sku: "ING-001",
    name: "Arabica Coffee Beans",
    category: "Coffee & Tea",
    quantity: "6",
    unit: "kg",
    minimum: "5",
    dailyUse: "0.9",
    days: "6.7",
    status: "Normal",
    updated: "24 Dec 2026",
    supplier: "Kopi Nusantara Roastery",
    price: "Rp165.000",
  },
  {
    sku: "ING-003",
    name: "Palm Sugar",
    category: "Sweeteners & Syrups",
    quantity: "4",
    unit: "kg",
    minimum: "3",
    dailyUse: "0.6",
    days: "6.7",
    status: "Normal",
    updated: "22 Dec 2026",
    supplier: "Gula Aren Sukabumi",
    price: "Rp38.000",
  },
  {
    sku: "ING-005",
    name: "Matcha Powder",
    category: "Powders",
    quantity: "0.9",
    unit: "kg",
    minimum: "0.5",
    dailyUse: "0.08",
    days: "11.0",
    status: "Normal",
    updated: "21 Dec 2026",
    supplier: "Uji Matcha Import",
    price: "Rp420.000",
  },
  {
    sku: "ING-007",
    name: "Vanilla Syrup",
    category: "Sweeteners & Syrups",
    quantity: "3",
    unit: "btl",
    minimum: "2",
    dailyUse: "0.25",
    days: "12.0",
    status: "Normal",
    updated: "20 Dec 2026",
    supplier: "Sari Aroma Syrup",
    price: "Rp110.000",
  },
];

export function statusTone(status: IngredientRow["status"]) {
  if (status === "Critical") return "critical" as const;
  if (status === "Low") return "low" as const;
  return "normal" as const;
}

export const suppliers = [
  ["Dairy Segar Bandung", "Hendra Wijaya", "+62 812-2041-8890", "orders@dairysegar.id", "Jl. Setiabudi 42, Bandung", "Rp14.820.000", "Active"],
  ["Kopi Nusantara Roastery", "Dimas Pratama", "+62 811-2204-512", "roastery@kopinusantara.id", "Jl. Riau 118, Bandung", "Rp21.450.000", "Active"],
  ["Cokelat Jawa Supply", "Siti Rahayu", "+62 813-9401-2210", "sales@cokelatjawa.co.id", "Jl. Diponegoro 19, Solo", "Rp4.560.000", "Active"],
  ["Sari Aroma Syrup", "Budi Santoso", "+62 815-7802-3341", "budi@sariaroma.id", "Jl. Ahmad Yani 88, Jakarta", "Rp5.280.000", "Active"],
  ["Gula Aren Sukabumi", "Asep Kurniawan", "+62 857-2109-4430", "asep@gulaaren.id", "Jl. Pelabuhan 7, Sukabumi", "Rp3.420.000", "Active"],
  ["Uji Matcha Import", "Kenji Sato", "+62 812-8871-0094", "trade@ujimatcha.id", "Jl. Sudirman 54, Jakarta", "Rp6.720.000", "Paused"],
];

export const transactions = [
  ["TRX-2026-0842", "24 Dec 2026, 07:45", "Iced Latte, Matcha Latte", "2", "Rp74.000", "QRIS", "Completed"],
  ["TRX-2026-0841", "24 Dec 2026, 07:38", "Palm Sugar Latte", "1", "Rp32.000", "Cash", "Completed"],
  ["TRX-2026-0840", "24 Dec 2026, 07:29", "Cappuccino, Croissant", "2", "Rp63.000", "QRIS", "Completed"],
  ["TRX-2026-0839", "24 Dec 2026, 07:21", "Caramel Macchiato", "1", "Rp38.000", "Debit Card", "Completed"],
  ["TRX-2026-0838", "24 Dec 2026, 07:14", "Hot Chocolate", "1", "Rp34.000", "QRIS", "Completed"],
  ["TRX-2026-0837", "24 Dec 2026, 07:08", "Americano", "1", "Rp26.000", "Cash", "Completed"],
  ["TRX-2026-0836", "24 Dec 2026, 07:02", "Iced Latte, Vanilla Latte", "2", "Rp70.000", "QRIS", "Voided"],
  ["TRX-2026-0835", "23 Dec 2026, 20:15", "Matcha Latte", "1", "Rp39.000", "QRIS", "Completed"],
];

export const purchaseOrders = [
  ["PO-2026-124", "24 Dec 2026", "3 suppliers", "4 items", "Rp1.440.000", "Draft"],
  ["PO-2026-123", "23 Dec 2026", "Kopi Nusantara Roastery", "1 item", "Rp1.650.000", "Approved"],
  ["PO-2026-119", "21 Dec 2026", "Dairy Segar Bandung", "2 items", "Rp768.000", "Received"],
  ["PO-2026-118", "20 Dec 2026", "Kopi Nusantara Roastery", "1 item", "Rp1.650.000", "Received"],
  ["PO-2026-115", "18 Dec 2026", "Gula Aren Sukabumi", "1 item", "Rp190.000", "Received"],
];
