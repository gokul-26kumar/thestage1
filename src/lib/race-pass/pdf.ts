import { PDFDocument } from "pdf-lib";

export async function renderRacePassPdfBuffer(
  pngBuffer: Buffer,
  registrationId: string,
  participantName: string
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`TheStage1 Official Runner Pass — ${registrationId}`);
  pdfDoc.setAuthor("THE STAGE 1");
  pdfDoc.setSubject(`Marathon Entry Pass for ${participantName}`);

  const pngImage = await pdfDoc.embedPng(pngBuffer);
  // Crisp 800 x 480 pt landscape ticket (2x Retina density from 1600 x 960 PNG)
  const page = pdfDoc.addPage([800, 480]);
  page.drawImage(pngImage, {
    x: 0,
    y: 0,
    width: 800,
    height: 480,
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
