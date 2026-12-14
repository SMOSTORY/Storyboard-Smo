import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import { format } from 'date-fns';

export const exportPdf = async (
  projectName: string, 
  lightMode: boolean = false,
  onProgress?: (current: number, total: number) => void
) => {
  try {
    const elements = Array.from(document.querySelectorAll('.board-page')) as HTMLElement[];
    if (!elements || elements.length === 0) {
      throw new Error('No storyboard pages found. Switch to Storyboard view first.');
    }

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    elements.forEach(el => el.classList.add('is-exporting'));
    if (lightMode) {
      elements.forEach(el => el.classList.add('light-export'));
    } else {
      elements.forEach(el => el.classList.add('dark'));
    }

    await new Promise(resolve => setTimeout(resolve, 50));
    const originalScrollY = window.scrollY;
    
    for (let i = 0; i < elements.length; i++) {
      if (onProgress) {
        onProgress(i + 1, elements.length);
      }
      const el = elements[i];
      
      el.scrollIntoView({ behavior: 'instant', block: 'start' });
      await new Promise(resolve => setTimeout(resolve, 50));
      
      const canvas = await html2canvas(el, {
        scale: 1.5,
        useCORS: true,
        backgroundColor: lightMode ? '#ffffff' : '#22252B',
        logging: false,
        ignoreElements: (node) => {
          if (node.classList?.contains('hide-in-export')) {
            return true;
          }
          if (node.tagName === 'INPUT' && (node as HTMLInputElement).type === 'file') {
            return true;
          }
          return false;
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      
      if (i > 0) {
        pdf.addPage();
      }
      
      const pdfWidth = 297;
      const pdfHeight = 210;
      
      pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
    }

    elements.forEach(el => {
      el.classList.remove('is-exporting');
      if (lightMode) el.classList.remove('light-export');
      else el.classList.remove('dark');
    });

    window.scrollTo({ top: originalScrollY, behavior: 'instant' });

    const safeProjectName = (projectName || 'Storyboard').trim().replace(/\s+/g, '_');
    pdf.save(`${safeProjectName}_${format(new Date(), 'yyyy-MM-dd_HHmm')}.pdf`);
  } catch (error) {
    const elements = Array.from(document.querySelectorAll('.board-page')) as HTMLElement[];
    elements.forEach(el => {
      el.classList.remove('is-exporting');
      if (lightMode) el.classList.remove('light-export');
      else el.classList.remove('dark');
    });
    console.error('PDF Export failed:', error);
    throw error;
  }
};
