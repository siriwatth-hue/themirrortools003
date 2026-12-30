import { ToolItem } from '../types/inventory';
import { BrandFilterValue, SPONSOR_BRANDS } from '../data/categories';

export function isSponsorBrand(brand: string): boolean {
  const normalized = brand.trim().toLowerCase();
  return SPONSOR_BRANDS.some(b => normalized.includes(b.toLowerCase()));
}

export function matchesBrandFilter(brand: string, filter: BrandFilterValue): boolean {
  if (filter === 'ALL') return true;
  const normalized = brand.trim().toLowerCase();
  if (filter === 'OTHER') {
    return !isSponsorBrand(brand);
  }
  return normalized.includes(filter.toLowerCase());
}

export function filterInventoryTools(
  tools: ToolItem[],
  params: {
    searchQuery: string;
    category: string;
    brand: BrandFilterValue;
    status: string;
  }
): ToolItem[] {
  const query = params.searchQuery.trim().toLowerCase();

  return tools.filter(tool => {
    const matchSearch =
      !query ||
      tool.name.toLowerCase().includes(query) ||
      tool.code.toLowerCase().includes(query) ||
      tool.brand.toLowerCase().includes(query) ||
      tool.model.toLowerCase().includes(query) ||
      tool.location.toLowerCase().includes(query) ||
      tool.category.toLowerCase().includes(query) ||
      (tool.subCategory || '').toLowerCase().includes(query) ||
      (tool.serialNumber || '').toLowerCase().includes(query) ||
      (tool.notes || '').toLowerCase().includes(query);

    const matchCategory =
      params.category === 'ALL' ||
      tool.categoryId === params.category ||
      tool.category === params.category;
    const matchBrand = matchesBrandFilter(tool.brand, params.brand);

    let matchStatus = true;
    if (params.status === 'AVAILABLE') {
      matchStatus = tool.availableQty > 0;
    } else if (params.status === 'BORROWED') {
      matchStatus = tool.borrowedQty > 0;
    } else if (params.status === 'LOW_STOCK') {
      matchStatus = tool.availableQty <= tool.minThreshold;
    } else if (params.status === 'MAINTENANCE') {
      matchStatus = tool.maintenanceQty > 0;
    }

    return matchSearch && matchCategory && matchBrand && matchStatus;
  });
}

export function countToolsByBrand(tools: ToolItem[]): Record<BrandFilterValue, number> {
  return {
    ALL: tools.length,
    Pumpkin: tools.filter(t => matchesBrandFilter(t.brand, 'Pumpkin')).length,
    DeWalt: tools.filter(t => matchesBrandFilter(t.brand, 'DeWalt')).length,
    Osuka: tools.filter(t => matchesBrandFilter(t.brand, 'Osuka')).length,
    OTHER: tools.filter(t => matchesBrandFilter(t.brand, 'OTHER')).length,
  };
}
