function saveFile(file, filename) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function reportDate(report) {
  return report.generatedAt.toLocaleDateString(undefined, { dateStyle: 'long' });
}

function snapshotLine(report) {
  return report.capturedAt ? 'Results as of ' + report.capturedAt.toLocaleString() : '';
}

// Draw the same report chart for PDF and Word. Keep the full question labels
// in the marksheet and shorten chart labels to fit on the page.
function drawChart(rows) {
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = Math.max(120, rows.length * 82 + 32);
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.fillStyle = '#f0f6f7';
  ctx.fillRect(0, 0, canvas.width / 2, canvas.height / 2);
  rows.forEach((row, index) => {
    const y = 22 + index * 41;
    const label = [...row.label];
    ctx.fillStyle = '#173443';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(label.length > 68 ? label.slice(0, 67).join('') + '…' : row.label, 12, y, 615);
    ctx.textAlign = 'right';
    ctx.fillText(row.value == null ? 'No grade' : row.value + '%', 708, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d6e4e8';
    ctx.fillRect(12, y + 8, 696, 10);
    ctx.fillStyle = '#167968';
    ctx.fillRect(12, y + 8, 696 * (row.value ?? 0) / 100, 10);
  });
  return { data: canvas.toDataURL('image/png'), height: Math.round(canvas.height * 500 / canvas.width) };
}

function chartsFor(report) {
  const charts = [];
  for (let start = 0; start < report.chart.length; start += 10) {
    charts.push(drawChart(report.chart.slice(start, start + 10)));
  }
  return charts;
}

async function createPdf(report) {
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
    import('pdfmake/build/pdfmake.js'), import('pdfmake/build/vfs_fonts.js'),
  ]);
  pdfMake.addVirtualFileSystem(fonts);
  const table = [[...report.headers], ...report.marks];
  return new Promise((resolve, reject) => {
    try {
      pdfMake.createPdf({
        pageSize: 'A4',
        pageMargins: [38, 38, 38, 42],
        defaultStyle: { fontSize: 10, color: '#173443' },
        styles: { title: { fontSize: 24, bold: true, margin: [0, 6, 0, 8] },
          heading: { fontSize: 14, bold: true, margin: [0, 16, 0, 8] } },
        footer: (page, count) => ({ text: `TeamFit · ${page} / ${count}`, alignment: 'center', fontSize: 9, color: '#526875' }),
        content: [
          { text: 'TEAMFIT ASSESSMENTS', bold: true, color: '#096a60' },
          { text: report.title, style: 'title' },
          { text: report.subject, bold: true },
          { text: report.status + ' · ' + reportDate(report), margin: [0, 4, 0, 8] },
          ...(snapshotLine(report) ? [{ text: snapshotLine(report), fontSize: 9 }] : []),
          { text: report.summary.join(' · '), fillColor: '#e7f4f0', margin: [0, 4, 0, 6] },
          ...(report.demo ? [{ text: 'Assessment dashboard · simulated data', style: 'heading' }, { table: { widths: report.metrics.map(() => '*'), body: [report.metrics.map(([label,value,detail]) => ({ stack: [{text:label,fontSize:9},{text:String(value),fontSize:19,bold:true},{text:detail,fontSize:8}],fillColor:'#e7f4f0',margin:[4,7,4,7]}))] }, layout:'noBorders' }] : []),
          { text: 'Performance by question', style: 'heading' },
          ...(report.chart.length ? chartsFor(report).map((chart) => ({
            image: chart.data, width: 500, margin: [0, 0, 0, 8],
          })) : ['No question results available.']),
          ...(report.distribution?.length ? [
            { text: 'Score distribution', style: 'heading' },
            { image: drawChart(report.distribution).data, width: 500, margin: [0, 0, 0, 8] },
            { text: report.distribution.map((row) => row.label + ' · ' + row.detail).join('   |   '), fontSize: 9 },
          ] : []),
          { text: 'Areas to review', style: 'heading' },
          { text: report.insightNote, margin: [0, 0, 0, 6] },
          ...(report.insights.length ? [{ ul: report.insights }] : []),
          { text: report.marksTitle, style: 'heading' },
          { table: {
            headerRows: 1, keepWithHeaderRows: report.marks.length ? 1 : 0, dontBreakRows: true,
            widths: report.headers.map((header, index) => index < 2 || header === 'Outcome' ? '*' : 40),
            body: table.map((row, index) => row.map((value) => ({
              text: value === '' ? '—' : String(value),
              bold: index === 0, fontSize: 9, fillColor: index === 0 ? '#e7f4f0' : index % 2 === 0 ? '#f5f8fa' : '#ffffff',
            }))),
          }, layout: 'lightHorizontalLines' },
        ],
      }).getBlob(resolve);
    } catch (error) { reject(error); }
  });
}

async function createWord(report) {
  const { Document, HeadingLevel, ImageRun, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } = await import('docx');
  const heading = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });
  const paragraph = (text) => new Paragraph({ text, spacing: { after: 120 } });
  const rows = [report.headers, ...report.marks].map((row, index) => new TableRow({
    tableHeader: index === 0,
    cantSplit: true,
    children: row.map((value) => new TableCell({
      shading: { fill: index === 0 ? 'E7F4F0' : index % 2 === 0 ? 'F5F8FA' : 'FFFFFF' },
      children: [new Paragraph({ children: [new TextRun({ text: value === '' ? '—' : String(value), bold: index === 0, size: 19 })] })],
    })),
  }));
  return Packer.toBlob(new Document({ title: report.title, sections: [{ children: [
    paragraph('TEAMFIT ASSESSMENTS'),
    new Paragraph({ text: report.title, heading: HeadingLevel.TITLE }),
    paragraph(report.subject),
    paragraph(report.status + ' · ' + reportDate(report)),
    ...(snapshotLine(report) ? [paragraph(snapshotLine(report))] : []),
    paragraph(report.summary.join(' · ')),
    ...(report.demo ? [heading('Assessment dashboard · simulated data'), new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[new TableRow({children:report.metrics.map(([label,value,detail])=>new TableCell({shading:{fill:'E7F4F0'},children:[paragraph(label),new Paragraph({children:[new TextRun({text:String(value),bold:true,size:36})]}),paragraph(detail)]}))})]})] : []),
    heading('Performance by question'),
    ...chartsFor(report).map((chart) => new Paragraph({ children: [
      new ImageRun({ type: 'png', data: chart.data, transformation: { width: 500, height: chart.height },
        altText: { title: 'Question scores', description: 'Bar chart showing percentage scores by question.', name: 'Scores' } }),
    ], spacing: { after: 120 } })),
    ...(!report.chart.length ? [paragraph('No question results available.')] : []),
    ...(report.distribution?.length ? [
      heading('Score distribution'),
      ...[drawChart(report.distribution)].map((chart) => new Paragraph({ children: [
        new ImageRun({ type: 'png', data: chart.data, transformation: { width: 500, height: chart.height },
          altText: { title: 'Score distribution', description: 'Class score bands by share of graded students.', name: 'Distribution' } }),
      ] })),
      ...report.distribution.map((row) => paragraph(row.label + ' · ' + row.detail)),
    ] : []),
    heading('Areas to review'), paragraph(report.insightNote),
    ...report.insights.map((line) => new Paragraph({ text: line, bullet: { level: 0 } })),
    heading(report.marksTitle),
    new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }),
  ] }] }));
}

async function createExcel(report) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const marksheet = [
    report.headers.map((header) => ({ value: header, fontWeight: 'bold' })),
    ...report.marks.map((row) => row.map((value) => value === '' ? null : value)),
  ];
  const sheets = [{ sheet: 'Marksheet', data: marksheet,
    columns: report.headers.map((header) => ({ width: ['Student', 'Question', 'Concept', 'Outcome'].includes(header) ? 30 : 14 })) }];
  sheets.push({ sheet: 'Assessment', data: [['Field', 'Value'], ['Report', report.title], ['Scope', report.subject],
    ['Status', report.status], ['Generated', reportDate(report)],
    ...(report.capturedAt ? [['Results captured', report.capturedAt.toISOString()]] : [])], columns: [{ width: 18 }, { width: 42 }] });
  if (report.questionRows?.length) sheets.push({ sheet: 'Question results', data: [
    ['Student', 'Question', 'Points', 'Max', 'Tests passed', 'Test cases', 'Attempts', 'Outcome'], ...report.questionRows,
  ], columns: [{width: 24}, {width: 32}] });
  return writeXlsxFile(sheets).toBlob();
}

export async function exportAssessment(report, format) {
  const exporters = { PDF: createPdf, DOCX: createWord, XLSX: createExcel };
  const file = await exporters[format](report);
  saveFile(file, report.filename + '.' + format.toLowerCase());
}
