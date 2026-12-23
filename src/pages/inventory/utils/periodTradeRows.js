// 기간 통계 한 행을 화면·엑셀에서 어떤 값으로 보여 줄지 정한다(두 곳이 같은 규칙을 쓰도록 한곳에 둔다).

const sameStock = (a, b) => Number(a?.openingKg ?? 0) === Number(b?.openingKg ?? 0);

const sameStat = (a, b) =>
  Number(a?.quantityKg ?? 0) === Number(b?.quantityKg ?? 0) && Number(a?.weighingCount ?? 0) === Number(b?.weighingCount ?? 0);

// 하위 품목 행이 아래에 보이면 겹치지 않게 품목 자체 값을, 아니면 하위 포함 합계를 보여준다.
// 단 고르지 않은 하위 품목 값이 있으면(품목 선택 조회) 자체 값만으로는 빠지는 값이 생기므로 하위 포함 합계를 둔다
export const periodRowView = (row, { parentIds, collapsedIds, ownExactIds, showStock }) => {
  const key = String(row.itemId);
  const hasChildren = parentIds.has(key);
  const collapsed = collapsedIds.has(key);
  const showsOwn = hasChildren && !collapsed && ownExactIds.has(key);
  const includesSubItems =
    !showsOwn &&
    (hasChildren ||
      !sameStat(row.purchase, row.ownPurchase) ||
      !sameStat(row.sale, row.ownSale) ||
      (showStock && !sameStock(row.stock, row.ownStock)));
  return {
    key,
    hasChildren,
    collapsed,
    showsOwn,
    includesSubItems,
    label: showsOwn ? `${row.itemName}(자체)` : includesSubItems ? `${row.itemName}(하위 포함)` : row.itemName,
    stock: showsOwn ? row.ownStock : row.stock,
    purchase: showsOwn ? row.ownPurchase : row.purchase,
    sale: showsOwn ? row.ownSale : row.sale,
  };
};
