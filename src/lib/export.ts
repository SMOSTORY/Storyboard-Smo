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
      alert('No pages found to export.');
      return;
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
      
      // Scroll into view to force browser to render images that might be off-screen
      el.scrollIntoView({ behavior: 'instant', block: 'start' });
      
      // Wait for the browser to render
      await new Promise(resolve => setTimeout(resolve, 50));
      
      const canvas = await html2canvas(el, {
        scale: 1.5,
        useCORS: true,
        backgroundColor: lightMode ? '#ffffff' : '#252525',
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
    
    let msg = String(error);
    if (error && typeof error === 'object' && (error as any).target) {
      if ((error as any).target.tagName) {
        msg = "Element failed to load: " + (error as any).target.tagName;
        if ((error as any).target.src) msg += " src=" + (error as any).target.src;
        if ((error as any).target.href) msg += " href=" + (error as any).target.href;
      }
    }
    alert(`Export failed: ${error instanceof Error ? error.message : msg}`);
  }
};

export const exportBookPdf = async (
  projectName: string,
  onProgress?: (current: number, total: number) => void
) => {
  try {
    const elements = Array.from(document.querySelectorAll('.book-page')) as HTMLElement[];
    if (!elements || elements.length === 0) {
      alert('No pages found to export. Switch to Book edit view first.');
      return;
    }

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    elements.forEach(el => el.classList.add('is-exporting'));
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
        backgroundColor: '#fdfdfd',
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
      const pdfHeight = 105; 
      
      // Let's position it vertically centered.
      const yOffset = (210 - 105) / 2;
      
      pdf.addImage(imgData, 'JPEG', 0, yOffset, pdfWidth, 105);
    }

    elements.forEach(el => {
      el.classList.remove('is-exporting');
    });

    window.scrollTo({ top: originalScrollY, behavior: 'instant' });

    const safeProjectName = (projectName || 'Book').trim().replace(/\s+/g, '_');
    pdf.save(`${safeProjectName}_Book_${format(new Date(), 'yyyy-MM-dd_HHmm')}.pdf`);
  } catch (error) {
    const elements = Array.from(document.querySelectorAll('.book-page')) as HTMLElement[];
    elements.forEach(el => el.classList.remove('is-exporting'));
    console.error('PDF Export failed:', error);
    alert(`Export failed: ${error instanceof Error ? error.message : String(error)}`);
  }
};
