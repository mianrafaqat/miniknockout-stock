import { jsPDF } from "jspdf";
import * as AutoTableModule from "jspdf-autotable";
import { formatMoney } from "./salesMonth.js";

// The package default-exports the function in the browser build but nests it under Node; accept both.
const autoTable = AutoTableModule.default?.default ?? AutoTableModule.default;
const GREEN = [31, 77, 59];

// Builds a supplier statement PDF and returns { blob, fileName }.
// Built-in PDF fonts are Latin-only: names in other scripts (e.g. Urdu) would not render.
export function buildLedgerPdf({ shopName, supplier, statement, from, to }) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const period = from || to ? `${from || "Start"}  to  ${to || "Today"}` : "All dates";

  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...GREEN);
  doc.text(shopName, 40, 46);
  doc.setFontSize(12).setTextColor(30, 30, 30);
  doc.text(`Supplier Ledger Statement`, 40, 66);

  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(70, 70, 70);
  doc.text(`Supplier: ${supplier.name}${supplier.phone ? `  (${supplier.phone})` : ""}`, 40, 86);
  doc.text(`Period: ${period}`, 40, 101);
  doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`, w - 40, 86, { align: "right" });

  const body = [
    ...(from ? [[{ content: "Balance brought forward", colSpan: 4, styles: { fontStyle: "italic" } }, formatMoney(statement.opening)]] : []),
    ...statement.rows.map((r) => [
      r.date,
      r.description,
      r.credit > 0 ? formatMoney(r.credit) : "-",
      r.debit > 0 ? formatMoney(r.debit) : "-",
      formatMoney(r.balance),
    ]),
  ];

  autoTable(doc, {
    startY: 118,
    head: [["Date", "Details", "Credit (+)", "Debit (-)", "Balance"]],
    body,
    foot: [["", "Totals for period", formatMoney(statement.totalCredit), formatMoney(statement.totalDebit), formatMoney(statement.closing)]],
    showFoot: "lastPage",
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 5, lineColor: [210, 225, 215], lineWidth: 0.5 },
    headStyles: { fillColor: GREEN, textColor: 255 },
    footStyles: { fillColor: [232, 244, 237], textColor: [20, 40, 30], fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 62 }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
    didParseCell: (d) => {
      if (d.section !== "body" && d.section !== "foot") return;
      if ([2, 3, 4].includes(d.column.index)) d.cell.styles.halign = "right";
    },
    didDrawPage: () => {
      doc.setFontSize(8).setTextColor(130, 130, 130);
      const h = doc.internal.pageSize.getHeight();
      doc.text(`${shopName} - ${supplier.name}`, 40, h - 20);
      doc.text(`Page ${doc.getNumberOfPages()}`, w - 40, h - 20, { align: "right" });
    },
  });

  const y = doc.lastAutoTable.finalY + 22;
  doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(...GREEN);
  doc.text(`Closing balance payable: ${formatMoney(statement.closing)}`, 40, y);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(100, 100, 100);
  doc.text("Credit = purchases / amounts owed to the supplier. Debit = payments made. Please report any mismatch.", 40, y + 16, { maxWidth: w - 80 });

  const safe = (t) => t.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
  const fileName = `${safe(supplier.name) || "supplier"}-ledger-${from || "start"}-to-${to || "today"}.pdf`;
  return { blob: doc.output("blob"), fileName };
}
