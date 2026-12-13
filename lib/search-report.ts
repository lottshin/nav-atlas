export type ReportRow = {
  name: string;
  impressions: number;
  clicks: number;
  ctr: number;
  position?: number;
};

// Search Console exports can contain a BOM, quoted keywords, commas, and embedded newlines.
function csv(text: string) {
  const records: string[][] = [];
  const raw = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  const delimiter = raw.split("\n", 1)[0].includes(";") ? ";" : ",";
  let record: string[] = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < raw.length; i++) {
    const char = raw[i];
    if (char === '"') {
      if (quoted && raw[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (char === delimiter || char === "\n")) {
      record.push(value.trim());
      value = "";
      if (char === "\n") {
        if (record.some(Boolean)) records.push(record);
        record = [];
      }
    } else value += char;
  }
  if (quoted || records.length < 2) throw new Error("Invalid CSV");
  return records;
}

export function readSearchReport(text: string) {
  const [header, ...records] = csv(text);
  const clicks = header.findIndex(s => /^(clicks|点击次数|点击量)$/i.test(s));
  const impressions = header.findIndex(s => /^(impressions|展示次数|展示量|曝光次数)$/i.test(s));
  const rank = header.findIndex(s => /^(position|average position|排名|平均排名)$/i.test(s));
  const label = header.findIndex(s => /^(top (queries|pages)|queries|pages|query|page|热门查询|热门搜索查询|查询|查询次数最多的查询|热门网页|网页|页面|搜索查询|日期|date)$/i.test(s));
  if (clicks < 0 || impressions < 0 || label < 0) throw new Error("Unrecognized report");
  function count(cell: string) {
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(cell)) throw new Error("Invalid metric");
    return Number(cell.replaceAll(",", ""));
  }
  const rows = records.map((row): ReportRow => {
    if (row.length !== header.length || !row[label]) throw new Error("Bad row");
    const views = count(row[impressions]);
    const visits = count(row[clicks]);
    const position = Number(row[rank]?.replace(",", "."));
    return { name: row[label], clicks: visits, impressions: views,
      ctr: views > 0 ? visits / views : 0, position: position > 0 && Number.isFinite(position) ? position : undefined };
  });
  return { label: header[label], rows };
}
