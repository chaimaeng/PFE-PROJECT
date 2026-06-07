import openpyxl

# Count rows and unique values in SL-DB for 2025
wb = openpyxl.load_workbook(r"C:\Users\shaym\Desktop\PFE\React app\Daily Scrap & Rework report.xlsx", read_only=True, data_only=True)
ws = wb["SL-DB"]

descriptions = set()
types = set()
wcs = set()
years = set()
items = set()
row_count = 0

for i, row in enumerate(ws.iter_rows(values_only=True)):
    if i == 0:
        headers = list(row)
        desc_idx = headers.index("description")
        type_idx = headers.index("Type")
        wc_idx = headers.index("wc")
        year_idx = headers.index("Year")
        item_idx = headers.index("item")
        continue
    year_val = row[year_idx]
    years.add(year_val)
    if year_val == 2025:
        row_count += 1
        descriptions.add(row[desc_idx])
        types.add(row[type_idx])
        wcs.add(row[wc_idx])
        items.add(row[item_idx])

wb.close()

print(f"Total 2025 rows: {row_count}")
print(f"\nYears in dataset: {sorted([y for y in years if y])}")
print(f"\nUnique descriptions ({len(descriptions)}):")
for d in sorted(descriptions, key=lambda x: str(x)):
    print(f"  - {d}")
print(f"\nUnique Types ({len(types)}):")
for t in sorted(types, key=lambda x: str(x)):
    print(f"  - {t}")
print(f"\nUnique WCs ({len(wcs)}):")
for w in sorted(wcs, key=lambda x: str(x)):
    print(f"  - {w}")
print(f"\nUnique Items count: {len(items)}")

# Also check Pouring_Qty for 2025
wb2 = openpyxl.load_workbook(r"C:\Users\shaym\Desktop\PFE\React app\Pouring_Qty.xlsx", read_only=True, data_only=True)
ws2 = wb2["Pouring_Qty"]
p_years = set()
p_wcs = set()
p_items = set()
p_row_count = 0

for i, row in enumerate(ws2.iter_rows(values_only=True)):
    if i == 0:
        continue
    date_val = row[0]
    if date_val and hasattr(date_val, 'year') and date_val.year == 2025:
        p_row_count += 1
        p_wcs.add(row[1])
        p_items.add(row[2])
    if date_val and hasattr(date_val, 'year'):
        p_years.add(date_val.year)

wb2.close()
print(f"\n{'='*60}")
print(f"Pouring_Qty - Years: {sorted(p_years)}")
print(f"Pouring_Qty - 2025 rows: {p_row_count}")
print(f"Pouring_Qty - 2025 unique WCs ({len(p_wcs)}): {sorted(p_wcs, key=str)}")
print(f"Pouring_Qty - 2025 unique Items: {len(p_items)}")
