package com.example.backend;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

import java.io.File;
import java.io.IOException;

public class GenerateTechnovaPdfTest {

    @Test
    public void generatePdf() throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDPage page1 = new PDPage();
            doc.addPage(page1);

            PDType1Font fontBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font fontRegular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page1)) {
                cs.beginText();
                cs.setFont(fontBold, 18);
                cs.newLineAtOffset(50, 750);
                cs.showText("TECHNOVA 2026 - NATIONAL LEVEL TECHNICAL SYMPOSIUM");

                cs.setFont(fontBold, 12);
                cs.newLineAtOffset(0, -30);
                cs.showText("Official Rules, Event Catalog and Guidelines");

                cs.setFont(fontRegular, 10);
                cs.newLineAtOffset(0, -25);
                cs.showText("Date: October 15, 2026 | Venue: Main Auditorium, Technova Campus");
                cs.newLineAtOffset(0, -15);
                cs.showText("Registration Fee: Rs. 200 per student (includes Lunch, Refreshments and Delegate Kit).");
                cs.newLineAtOffset(0, -15);
                cs.showText("All participants must carry their valid College ID card and confirmation receipt.");

                cs.setFont(fontBold, 12);
                cs.newLineAtOffset(0, -25);
                cs.showText("1. TECHNICAL EVENTS");

                cs.setFont(fontBold, 10);
                cs.newLineAtOffset(0, -18);
                cs.showText("Event 1.1: Code Relay (Team of 2)");
                cs.setFont(fontRegular, 10);
                cs.newLineAtOffset(0, -14);
                cs.showText("Rules: Round 1 (MCQ aptitude and logic), Round 2 (Relay coding - switch every 10 mins).");
                cs.newLineAtOffset(0, -14);
                cs.showText(
                        "Languages allowed: C, C++, Java, and Python. Use of AI tools or phones is strictly prohibited.");
                cs.newLineAtOffset(0, -14);
                cs.showText("Prizes: 1st Prize Rs. 5000 + Trophy, 2nd Prize Rs. 3000 + Trophy.");

                cs.setFont(fontBold, 10);
                cs.newLineAtOffset(0, -20);
                cs.showText("Event 1.2: Web Dev Sprint (Solo or Team of 2)");
                cs.setFont(fontRegular, 10);
                cs.newLineAtOffset(0, -14);
                cs.showText("Duration: 2 hours. Theme announced on-spot. HTML, CSS, JavaScript, React allowed.");
                cs.newLineAtOffset(0, -14);
                cs.showText("Judging Criteria: UI/UX design (40%), Responsiveness (30%), Functionality (30%).");
                cs.newLineAtOffset(0, -14);
                cs.showText("Prizes: 1st Prize Rs. 5000, 2nd Prize Rs. 2500.");

                cs.setFont(fontBold, 10);
                cs.newLineAtOffset(0, -20);
                cs.showText("Event 1.3: Paper Presentation");
                cs.setFont(fontRegular, 10);
                cs.newLineAtOffset(0, -14);
                cs.showText("Topics: Generative AI, Quantum Computing, Cloud Security, IoT in Healthcare.");
                cs.newLineAtOffset(0, -14);
                cs.showText("Time: 8 minutes presentation + 2 minutes Q&A with the jury.");

                cs.setFont(fontBold, 12);
                cs.newLineAtOffset(0, -25);
                cs.showText("2. NON-TECHNICAL EVENTS");

                cs.setFont(fontBold, 10);
                cs.newLineAtOffset(0, -18);
                cs.showText("Event 2.1: Tech Quiz - Mind Spark");
                cs.setFont(fontRegular, 10);
                cs.newLineAtOffset(0, -14);
                cs.showText("Buzzer round and rapid fire. Topics: IT history, tech leaders, gadgets, logos.");

                cs.setFont(fontBold, 10);
                cs.newLineAtOffset(0, -20);
                cs.showText("Event 2.2: Esports (Valorant and FIFA 24)");
                cs.setFont(fontRegular, 10);
                cs.newLineAtOffset(0, -14);
                cs.showText("Knockout tournament format. Bring your own peripherals (optional).");

                cs.setFont(fontBold, 12);
                cs.newLineAtOffset(0, -25);
                cs.showText("3. FOOD, LOTS AND CERTIFICATES");
                cs.setFont(fontRegular, 10);
                cs.newLineAtOffset(0, -14);
                cs.showText("Veg and Non-Veg lunch options are available based on registration choice.");
                cs.newLineAtOffset(0, -14);
                cs.showText("Colleges will receive their allotted Lot Number on the event morning.");
                cs.newLineAtOffset(0, -14);
                cs.showText(
                        "Certificates of participation will be awarded to all attendees at the valedictory ceremony.");
                cs.newLineAtOffset(0, -14);
                cs.showText("Coordinator Contact: Dr. R. Kamala, Email: technova2026@technova.edu, Phone: 9876543210.");

                cs.endText();
            }

            File output = new File("target/TECHNOVA.pdf");
            output.getParentFile().mkdirs();
            doc.save(output);
            System.out.println("TECHNOVA.pdf generated successfully at: " + output.getAbsolutePath());
        }
    }
}
