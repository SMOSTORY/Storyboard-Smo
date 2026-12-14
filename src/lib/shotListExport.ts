import { jsPDF } from 'jspdf';
import { format } from 'date-fns';
import { DocumentaryShot, GearCategory, TimeOfDay } from '../types';

export type ShotGroupMode = 'scene' | 'location' | 'time';

export const TIME_OF_DAY_META: Record<
  TimeOfDay,
  { label: string; window: string; order: number }
> = {
  morning: { label: 'Morning', window: '06:00–10:30', order: 1 },
  midday: { label: 'Midday', window: '10:30–15:30', order: 2 },
  'golden-hour': { label: 'Golden Hour', window: '16:30–18:30', order: 3 },
  evening: { label: 'Evening', window: '18:30–21:30', order: 4 },
  night: { label: 'Night', window: '21:30–05:30', order: 5 },
  flexible: { label: 'Flexible', window: 'Anytime', order: 6 },
};

export const FOOTAGE_TYPE_LABELS: Record<string, string> = {
  'a-roll': 'A-Roll',
  'b-roll': 'B-Roll',
  interview: 'Interview',
  'nat-sound': 'Nat Sound',
  archival: 'Archival',
  establishing: 'Establishing',
};

export const PRIORITY_LABELS: Record<string, string> = {
  'must-have': 'Must-Have',
  recommended: 'Recommended',
  'nice-to-have': 'Nice-to-Have',
};

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportShotListCsv(title: string, shots: DocumentaryShot[]) {
  const headers = [
    'Shot #',
    'Captured',
    'Scene',
    'Location',
    'Time of Day',
    'Time Cue',
    'Footage Type',
    'Shot Size',
    'Focal Length',
    'Movement / Rig',
    'Visual Description',
    'Audio Notes',
    'Lighting Notes',
    'Equipment',
    'Priority',
    'Est. Minutes',
    'Script Excerpt',
  ];

  const rows = shots.map((s) =>
    [
      s.shotNumber,
      s.completed ? 'Yes' : 'No',
      s.scene,
      s.location,
      TIME_OF_DAY_META[s.timeOfDay]?.label || s.timeOfDay,
      s.timeOfDayReason,
      FOOTAGE_TYPE_LABELS[s.footageType] || s.footageType,
      s.shotSize,
      s.focalLength,
      s.cameraMovement,
      s.description,
      s.audioNotes,
      s.lightingNotes,
      (s.equipment || []).join('; '),
      PRIORITY_LABELS[s.priority] || s.priority,
      s.estimatedMinutes,
      s.scriptExcerpt,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  // UTF-8 BOM so Excel displays umlauts & accents cleanly
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = (title || 'Documentary_Shot_List').trim().replace(/\s+/g, '_');
  a.download = `${safeName}_ShotList_${format(new Date(), 'yyyy-MM-dd_HHmm')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportShotListPdf(
  title: string,
  summary: string,
  groups: { key: string; label: string; subtitle: string; shots: DocumentaryShot[] }[],
  groupMode: ShotGroupMode,
  gearChecklist: GearCategory[]
) {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const usableWidth = pageWidth - margin * 2;
  let y = 16;

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 16) {
      pdf.addPage();
      y = 16;
    }
  };

  // Document Header
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(25, 23, 21);
  pdf.text(title || 'Documentary Shot List', margin, y);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(110, 105, 98);
  const groupLabel =
    groupMode === 'scene' ? 'Grouped by Scene' : groupMode === 'location' ? 'Grouped by Location' : 'Grouped by Time of Day';
  pdf.text(
    `${groupLabel}  ·  Generated ${format(new Date(), 'yyyy-MM-dd HH:mm')}`,
    pageWidth - margin,
    y,
    { align: 'right' }
  );
  y += 6;

  if (summary) {
    pdf.setFontSize(9.5);
    pdf.setTextColor(80, 76, 70);
    const summaryLines = pdf.splitTextToSize(summary, usableWidth);
    pdf.text(summaryLines, margin, y);
    y += summaryLines.length * 4.5 + 2;
  }

  pdf.setDrawColor(200, 194, 182);
  pdf.setLineWidth(0.35);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 6;

  // Groups & Shots
  groups.forEach((group) => {
    checkPageBreak(18);

    // Group Header Bar
    pdf.setFillColor(242, 239, 233);
    pdf.setDrawColor(207, 201, 190);
    pdf.roundedRect(margin, y - 4, usableWidth, 8.5, 1.2, 1.2, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(27, 25, 23);
    pdf.text(group.label, margin + 3, y + 1.5);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 95, 88);
    pdf.text(group.subtitle, pageWidth - margin - 3, y + 1.5, { align: 'right' });
    y += 9;

    group.shots.forEach((shot) => {
      const descLines = pdf.splitTextToSize(shot.description || '', usableWidth - 20);
      const techLine = [
        TIME_OF_DAY_META[shot.timeOfDay]?.label || shot.timeOfDay,
        shot.timeOfDayReason ? `(${shot.timeOfDayReason})` : '',
        FOOTAGE_TYPE_LABELS[shot.footageType] || shot.footageType,
        shot.shotSize,
        shot.focalLength,
        shot.cameraMovement,
        PRIORITY_LABELS[shot.priority] || shot.priority,
        `${shot.estimatedMinutes}m`,
      ]
        .filter(Boolean)
        .join('  ·  ');
      const techLines = pdf.splitTextToSize(techLine, usableWidth - 20);

      const extraNotes = [
        shot.location && groupMode !== 'location' ? `Loc: ${shot.location}` : '',
        shot.scene && groupMode !== 'scene' ? `Scene: ${shot.scene}` : '',
        shot.audioNotes ? `Audio: ${shot.audioNotes}` : '',
        shot.lightingNotes ? `Light: ${shot.lightingNotes}` : '',
      ]
        .filter(Boolean)
        .join('   |   ');
      const extraLines = extraNotes ? pdf.splitTextToSize(extraNotes, usableWidth - 20) : [];

      const rowHeight =
        descLines.length * 4.2 +
        techLines.length * 3.6 +
        (extraLines.length > 0 ? extraLines.length * 3.6 + 1 : 0) +
        5;

      checkPageBreak(rowHeight);

      // Checkbox
      pdf.setDrawColor(130, 124, 115);
      pdf.setLineWidth(0.3);
      pdf.rect(margin + 1, y - 3, 3.6, 3.6);
      if (shot.completed) {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        pdf.setTextColor(23, 115, 68);
        pdf.text('x', margin + 2.1, y - 0.3);
      }

      // Shot Number
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(95, 89, 82);
      pdf.text(`#${shot.shotNumber}`, margin + 7, y);

      // Description
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(25, 23, 21);
      pdf.text(descLines, margin + 18, y);
      let lineY = y + descLines.length * 4.2;

      // Tech Line
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(145, 72, 22);
      pdf.text(techLines, margin + 18, lineY);
      lineY += techLines.length * 3.6 + 0.5;

      // Extra Notes
      if (extraLines.length > 0) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.8);
        pdf.setTextColor(95, 90, 84);
        pdf.text(extraLines, margin + 18, lineY);
        lineY += extraLines.length * 3.6;
      }

      pdf.setDrawColor(232, 228, 220);
      pdf.setLineWidth(0.2);
      pdf.line(margin, lineY + 1.5, pageWidth - margin, lineY + 1.5);
      y = lineY + 5;
    });

    y += 3;
  });

  // Gear Checklist Section
  if (gearChecklist.length > 0) {
    checkPageBreak(26);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(25, 23, 21);
    pdf.text('Field Gear Checklist', margin, y);
    y += 5.5;

    gearChecklist.forEach((cat) => {
      checkPageBreak(12);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(90, 84, 78);
      pdf.text(cat.category, margin, y);
      y += 4;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(35, 33, 30);
      const gearText = cat.items.map((item) => `[ ] ${item}`).join('    ');
      const lines = pdf.splitTextToSize(gearText, usableWidth);
      pdf.text(lines, margin, y);
      y += lines.length * 4 + 3;
    });
  }

  const safeName = (title || 'Documentary_Shot_List').trim().replace(/\s+/g, '_');
  pdf.save(`${safeName}_ShotList_${format(new Date(), 'yyyy-MM-dd_HHmm')}.pdf`);
}
