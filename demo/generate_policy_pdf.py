"""Generate the fictional demo company policy PDFs (Swedish + English) for ToolSure.

Usage:  python demo/generate_policy_pdf.py
Needs:  pip install fpdf2  (uses Arial from C:/Windows/Fonts; override with FONT_DIR)

All people, numbers and the company are fictional. Phone numbers come from the
range PTS reserves for fiction (070-1740605..699), and the personnummer is
Skatteverket's well-known test number.
"""

import os
from pathlib import Path

from fpdf import FPDF

FONT_DIR = Path(os.environ.get("FONT_DIR", "C:/Windows/Fonts"))
OUT_DIR = Path(__file__).resolve().parent

ACCENT = (31, 78, 121)
GREY = (90, 90, 90)

# Block types: h1, sub, meta [(k, v)], h2, h3, p, bullets [..], conf (title, text)
CONTENT = {
    "sv": {
        "filename": "kvarnbacken-tech-policy-sv.pdf",
        "doc_title": "Informationssäkerhets- och AI-policy",
        "footer": "Kvarnbacken Tech AB – Intern – Sida {page} av {nb}",
        "blocks": [
            ("h1", "Informationssäkerhets- och AI-policy"),
            ("sub", "Kvarnbacken Tech AB – gäller alla medarbetare och underkonsulter"),
            ("meta", [
                ("Organisationsnummer", "559012-3450"),
                ("Besöksadress", "Exempelgatan 12, 111 22 Stockholm"),
                ("Version", "2.1"),
                ("Fastställd", "2026-09-15 av VD Anna Lindqvist"),
                ("Ägare", "Johan Ek, IT- och säkerhetsansvarig"),
                ("Nästa revision", "September 2027"),
                ("Klassning", "Intern"),
            ]),
            ("h2", "1. Syfte och omfattning"),
            ("p", "Kvarnbacken Tech AB är ett IT-konsultbolag med cirka 60 medarbetare som utvecklar och förvaltar system åt kunder inom bank, offentlig sektor och handel. Denna policy beskriver hur vi skyddar vår egen och våra kunders information, och hur AI-verktyg får användas i arbetet. Policyn gäller alla anställda, underkonsulter och praktikanter, oavsett om arbetet utförs på kontoret, hemma eller hos kund."),
            ("h2", "2. Roller och ansvar"),
            ("bullets", [
                "VD ansvarar för att policyn fastställs och följs.",
                "IT- och säkerhetsansvarig (Johan Ek, johan.ek@kvarnbackentech.se, 070-174 06 42) godkänner nya IT- och AI-verktyg och leder incidenthantering.",
                "Dataskyddsombud (Sara Nordin, dataskydd@kvarnbackentech.se) bedömer behandling av personuppgifter och genomför konsekvensbedömningar (DPIA).",
                "Varje medarbetare ansvarar för att följa policyn och rapportera avvikelser.",
            ]),
            ("h2", "3. Informationsklassning"),
            ("p", "All information klassas i en av fyra nivåer. Klassningen styr vilka verktyg informationen får hanteras i."),
            ("bullets", [
                "Öppen: information som redan är publik, t.ex. vår webbplats och publicerade blogginlägg.",
                "Intern: interna rutiner, mötesanteckningar och denna policy.",
                "Konfidentiell: kunddata, kunders källkod, offerter, avtal, personaldata och ekonomisk information.",
                "Strikt konfidentiell: lösenord, API-nycklar, säkerhetsrapporter och kunders produktionsdata.",
            ]),
            ("h2", "4. Personuppgifter och dataskydd"),
            ("bullets", [
                "Personuppgifter behandlas enligt dataskyddsförordningen (GDPR). Endast de uppgifter som behövs för ändamålet får behandlas.",
                "Leverantörer som behandlar personuppgifter för vår eller våra kunders räkning ska ha ett undertecknat personuppgiftsbiträdesavtal (PUB-avtal/DPA) innan de används.",
                "Personuppgifter och konfidentiell information ska lagras och behandlas inom EU/EES.",
                "Överföring till land utanför EU/EES kräver godkännande från dataskyddsombudet samt giltig överföringsmekanism (beslut om adekvat skyddsnivå, t.ex. EU-US Data Privacy Framework, eller standardavtalsklausuler).",
                "Överföring till länder som saknar beslut om adekvat skyddsnivå och där myndigheter kan kräva tillgång till data, till exempel Kina och Ryssland, är inte tillåten.",
            ]),
            ("h2", "5. Riktlinjer för AI-verktyg"),
            ("p", "AI-verktyg kan göra oss effektivare, men innebär risker för dataläckor, felaktiga svar och regelbrott. Följande regler gäller för alla AI-verktyg, inklusive chattassistenter, kodassistenter, mötesassistenter och bildverktyg."),
            ("h3", "5.1 Godkända verktyg"),
            ("p", "Endast verktyg som är godkända av IT- och säkerhetsansvarig får användas i arbetet. Godkända verktyg per 2026-09-15:"),
            ("bullets", [
                "Microsoft 365 Copilot via företagets licens och inloggning (Entra ID).",
                "GitHub Copilot Business via företagets organisation, med inställningen som blockerar förslag som matchar publik kod aktiverad.",
            ]),
            ("p", "Övriga verktyg kräver en ansökan till IT. Bedömningen omfattar dataskydd, var data lagras, avtalsvillkor och säkerhetscertifieringar."),
            ("h3", "5.2 Krav på leverantör och tjänst"),
            ("p", "Ett AI-verktyg får endast godkännas om samtliga krav nedan är uppfyllda:"),
            ("bullets", [
                "Leverantören får inte använda våra eller våra kunders data för att träna eller förbättra sina AI-modeller.",
                "Data lagras och behandlas inom EU/EES, eller överförs enligt kraven i avsnitt 4.",
                "Ett PUB-avtal (DPA) finns och har undertecknats.",
                "Leverantören har ISO/IEC 27001-certifiering eller SOC 2 Type II-rapport.",
                "Tjänsten erbjuder administratörskontroll, inloggning via företagskonto och möjlighet att radera data.",
            ]),
            ("h3", "5.3 Förbjuden användning"),
            ("bullets", [
                "Gratisversioner och privata konton av AI-tjänster får inte användas för arbetsuppgifter.",
                "Konfidentiell eller strikt konfidentiell information, inklusive kunders källkod, får aldrig matas in i ett AI-verktyg som inte är godkänt.",
                "Lösenord, API-nycklar och andra hemligheter får aldrig matas in i något AI-verktyg.",
                "AI-tjänster från leverantörer i länder som avses i avsnitt 4, sista punkten, får inte användas, inte heller för öppen information.",
                "Webbläsartillägg med AI-funktioner som läser sidinnehåll är inte tillåtna utan godkännande.",
            ]),
            ("h3", "5.4 Mötesassistenter och transkribering"),
            ("p", "AI-verktyg som spelar in, transkriberar eller sammanfattar möten får endast användas om alla deltagare informerats och samtyckt i förväg. I kundmöten krävs kundens skriftliga godkännande. Inspelningar och transkript ska raderas senast 30 dagar efter mötet."),
            ("h3", "5.5 Kod och utveckling"),
            ("p", "AI-genererad kod ska granskas av en utvecklare innan den checkas in, på samma sätt som annan kod. Kunders källkod får endast hanteras i AI-verktyg som kunden har godkänt i avtal. Licensvillkor för genererad kod ska beaktas."),
            ("h3", "5.6 HR, rekrytering och personalbeslut"),
            ("p", "AI får inte användas för att sortera, ranka eller bedöma kandidater eller anställda, eller för att övervaka anställdas prestation, utan godkännande från HR-chef och dataskyddsombud. Sådan användning kan utgöra högrisk enligt EU:s AI-förordning (bilaga III)."),
            ("h3", "5.7 Transparens och kvalitet"),
            ("p", "Medarbetaren är alltid ansvarig för resultatet. AI-genererat innehåll ska faktagranskas. Leveranser till kund som till väsentlig del skapats med AI ska märkas som det, om inte annat avtalats med kunden."),
            ("h3", "5.8 AI-kunnighet"),
            ("p", "Alla medarbetare ska genomgå företagets utbildning i ansvarsfull AI-användning minst en gång per år, i enlighet med kravet på AI-kunnighet i AI-förordningen (artikel 4)."),
            ("h2", "6. Incidenthantering"),
            ("p", "Misstänkta säkerhetsincidenter, till exempel att konfidentiell information har matats in i ett ej godkänt AI-verktyg, ska rapporteras till IT- och säkerhetsansvarig inom 24 timmar. Vid personuppgiftsincident anmäler dataskyddsombudet till Integritetsskyddsmyndigheten (IMY) inom 72 timmar när så krävs."),
            ("h2", "7. Budget och uppföljning"),
            ("conf", ("KONFIDENTIELLT – får ej spridas utanför företaget",
                      "Budgeten för AI-licenser och utbildning 2027 är 480 000 kr. Satsningen motiveras av att omsättningen 2025 uppgick till 74 MSEK och att vinsten ökade med 12 % efter införandet av Microsoft 365 Copilot. Utfallet följs upp kvartalsvis av ledningsgruppen.")),
            ("h2", "8. Efterlevnad"),
            ("p", "Brott mot denna policy kan leda till arbetsrättsliga åtgärder. Policyn ses över årligen eller vid väsentliga förändringar i lagstiftning, till exempel när nya delar av AI-förordningen börjar tillämpas."),
            ("h2", "9. Kontakt"),
            ("p", "Frågor om policyn besvaras av IT- och säkerhetsansvarig. Firmatecknare: Anna Lindqvist (19121212-1212), VD."),
        ],
    },
    "en": {
        "filename": "kvarnbacken-tech-policy-en.pdf",
        "doc_title": "Information Security and AI Policy",
        "footer": "Kvarnbacken Tech AB – Internal – Page {page} of {nb}",
        "blocks": [
            ("h1", "Information Security and AI Policy"),
            ("sub", "Kvarnbacken Tech AB – applies to all employees and subcontractors"),
            ("meta", [
                ("Company reg. no.", "559012-3450"),
                ("Office address", "Exempelgatan 12, 111 22 Stockholm, Sweden"),
                ("Version", "2.1"),
                ("Approved", "2026-09-15 by CEO Anna Lindqvist"),
                ("Owner", "Johan Ek, Head of IT and Security"),
                ("Next review", "September 2027"),
                ("Classification", "Internal"),
            ]),
            ("h2", "1. Purpose and scope"),
            ("p", "Kvarnbacken Tech AB is an IT consultancy with about 60 employees that builds and maintains systems for clients in banking, the public sector and retail. This policy describes how we protect our own information and our clients' information, and how AI tools may be used at work. It applies to all employees, subcontractors and interns, whether they work at the office, at home or on client premises."),
            ("h2", "2. Roles and responsibilities"),
            ("bullets", [
                "The CEO is responsible for approving this policy and making sure it is followed.",
                "The Head of IT and Security (Johan Ek, johan.ek@kvarnbackentech.se, +46 70 174 06 42) approves new IT and AI tools and leads incident handling.",
                "The Data Protection Officer (Sara Nordin, dataskydd@kvarnbackentech.se) assesses processing of personal data and carries out data protection impact assessments (DPIA).",
                "Every employee is responsible for following this policy and reporting deviations.",
            ]),
            ("h2", "3. Information classification"),
            ("p", "All information is classified at one of four levels. The level decides which tools the information may be handled in."),
            ("bullets", [
                "Public: information that is already public, such as our website and published blog posts.",
                "Internal: internal procedures, meeting notes and this policy.",
                "Confidential: client data, client source code, quotes, contracts, staff data and financial information.",
                "Strictly confidential: passwords, API keys, security reports and clients' production data.",
            ]),
            ("h2", "4. Personal data and data protection"),
            ("bullets", [
                "Personal data is processed in line with the General Data Protection Regulation (GDPR). Only the data needed for the purpose may be processed.",
                "Vendors that process personal data on behalf of us or our clients must have a signed data processing agreement (DPA) before they are used.",
                "Personal data and confidential information must be stored and processed within the EU/EEA.",
                "Transfers outside the EU/EEA require approval from the Data Protection Officer and a valid transfer mechanism (an adequacy decision, e.g. the EU-US Data Privacy Framework, or standard contractual clauses).",
                "Transfers to countries without an adequacy decision where authorities can demand access to data, such as China and Russia, are not allowed.",
            ]),
            ("h2", "5. Rules for AI tools"),
            ("p", "AI tools can make us more efficient, but they bring risks of data leaks, incorrect answers and breaking the rules. The following rules apply to all AI tools, including chat assistants, coding assistants, meeting assistants and image tools."),
            ("h3", "5.1 Approved tools"),
            ("p", "Only tools approved by the Head of IT and Security may be used for work. Approved tools as of 2026-09-15:"),
            ("bullets", [
                "Microsoft 365 Copilot through the company licence and sign-in (Entra ID).",
                "GitHub Copilot Business through the company organisation, with the setting that blocks suggestions matching public code turned on.",
            ]),
            ("p", "Any other tool requires an application to IT. The assessment covers data protection, where data is stored, contract terms and security certifications."),
            ("h3", "5.2 Requirements for vendors and services"),
            ("p", "An AI tool may only be approved if all of the requirements below are met:"),
            ("bullets", [
                "The vendor must not use our data or our clients' data to train or improve its AI models.",
                "Data is stored and processed within the EU/EEA, or transferred according to the requirements in section 4.",
                "A data processing agreement (DPA) exists and has been signed.",
                "The vendor holds ISO/IEC 27001 certification or a SOC 2 Type II report.",
                "The service offers admin controls, sign-in with a company account and the ability to delete data.",
            ]),
            ("h3", "5.3 Prohibited use"),
            ("bullets", [
                "Free versions and personal accounts of AI services must not be used for work tasks.",
                "Confidential or strictly confidential information, including client source code, must never be entered into an AI tool that is not approved.",
                "Passwords, API keys and other secrets must never be entered into any AI tool.",
                "AI services from vendors in the countries referred to in the last point of section 4 must not be used, not even for public information.",
                "Browser extensions with AI features that read page content are not allowed without approval.",
            ]),
            ("h3", "5.4 Meeting assistants and transcription"),
            ("p", "AI tools that record, transcribe or summarise meetings may only be used if all participants have been informed and have agreed in advance. Client meetings require the client's written consent. Recordings and transcripts must be deleted no later than 30 days after the meeting."),
            ("h3", "5.5 Code and development"),
            ("p", "AI-generated code must be reviewed by a developer before it is committed, just like any other code. Client source code may only be handled in AI tools that the client has approved in the contract. Licence terms for generated code must be taken into account."),
            ("h3", "5.6 HR, recruitment and staff decisions"),
            ("p", "AI must not be used to sort, rank or assess candidates or employees, or to monitor employee performance, without approval from the HR manager and the Data Protection Officer. Such use may be high-risk under the EU AI Act (Annex III)."),
            ("h3", "5.7 Transparency and quality"),
            ("p", "The employee is always responsible for the result. AI-generated content must be fact-checked. Deliverables to clients that were largely created with AI must be labelled as such, unless otherwise agreed with the client."),
            ("h3", "5.8 AI literacy"),
            ("p", "All employees must complete the company's training on responsible AI use at least once a year, in line with the AI literacy requirement in the AI Act (Article 4)."),
            ("h2", "6. Incident handling"),
            ("p", "Suspected security incidents, for example confidential information entered into an unapproved AI tool, must be reported to the Head of IT and Security within 24 hours. For personal data breaches, the Data Protection Officer notifies the Swedish Authority for Privacy Protection (IMY) within 72 hours where required."),
            ("h2", "7. Budget and follow-up"),
            ("conf", ("CONFIDENTIAL – internal only, do not share outside the company",
                      "The budget for AI licences and training in 2027 is SEK 480,000. The investment is justified by revenue of SEK 74 million in 2025 and a profit increase of 12% after Microsoft 365 Copilot was introduced. Results are reviewed quarterly by the management team.")),
            ("h2", "8. Compliance"),
            ("p", "Breaches of this policy may lead to disciplinary action. The policy is reviewed every year, or when there are significant changes in legislation, for example when new parts of the AI Act start to apply."),
            ("h2", "9. Contact"),
            ("p", "Questions about this policy are answered by the Head of IT and Security. Authorised signatory: Anna Lindqvist (19121212-1212), CEO."),
        ],
    },
}


class PolicyPDF(FPDF):
    def __init__(self, footer_text):
        super().__init__(format="A4")
        self.footer_text = footer_text
        self.add_font("Arial", "", str(FONT_DIR / "arial.ttf"))
        self.add_font("Arial", "B", str(FONT_DIR / "arialbd.ttf"))
        self.add_font("Arial", "I", str(FONT_DIR / "ariali.ttf"))
        self.set_margins(22, 20, 22)
        self.set_auto_page_break(True, margin=20)

    def header(self):
        self.set_font("Arial", "B", 9)
        self.set_text_color(*ACCENT)
        self.cell(0, 5, "KVARNBACKEN TECH AB", new_x="LMARGIN", new_y="NEXT")
        self.set_draw_color(*ACCENT)
        self.set_line_width(0.4)
        self.line(self.l_margin, self.get_y() + 1, self.w - self.r_margin, self.get_y() + 1)
        self.ln(6)

    def footer(self):
        self.set_y(-14)
        self.set_font("Arial", "", 8)
        self.set_text_color(*GREY)
        text = self.footer_text.format(page=self.page_no(), nb="{nb}")
        self.cell(0, 5, text, align="C")


def render(lang):
    spec = CONTENT[lang]
    pdf = PolicyPDF(spec["footer"])
    pdf.set_title(spec["doc_title"])
    pdf.set_author("Kvarnbacken Tech AB")
    pdf.set_lang(lang)
    pdf.alias_nb_pages("{nb}")
    pdf.add_page()
    width = pdf.w - pdf.l_margin - pdf.r_margin

    for kind, data in spec["blocks"]:
        pdf.set_text_color(0, 0, 0)
        if kind == "h1":
            pdf.set_font("Arial", "B", 20)
            pdf.set_text_color(*ACCENT)
            pdf.multi_cell(width, 9, data, new_x="LMARGIN", new_y="NEXT")
        elif kind == "sub":
            pdf.set_font("Arial", "I", 11)
            pdf.set_text_color(*GREY)
            pdf.multi_cell(width, 6, data, new_x="LMARGIN", new_y="NEXT")
            pdf.ln(4)
        elif kind == "meta":
            pdf.set_fill_color(242, 245, 249)
            for key, value in data:
                pdf.set_font("Arial", "B", 9.5)
                pdf.cell(45, 6, "  " + key, fill=True)
                pdf.set_font("Arial", "", 9.5)
                pdf.cell(width - 45, 6, value, fill=True, new_x="LMARGIN", new_y="NEXT")
            pdf.ln(5)
        elif kind == "h2":
            if pdf.get_y() > pdf.h - 50:
                pdf.add_page()
            pdf.ln(3)
            pdf.set_font("Arial", "B", 13)
            pdf.set_text_color(*ACCENT)
            pdf.multi_cell(width, 7, data, new_x="LMARGIN", new_y="NEXT")
            pdf.ln(1)
        elif kind == "h3":
            if pdf.get_y() > pdf.h - 40:
                pdf.add_page()
            pdf.ln(1)
            pdf.set_font("Arial", "B", 10.5)
            pdf.multi_cell(width, 6, data, new_x="LMARGIN", new_y="NEXT")
        elif kind == "p":
            pdf.set_font("Arial", "", 10)
            pdf.multi_cell(width, 5.2, data, align="L", new_x="LMARGIN", new_y="NEXT")
            pdf.ln(2)
        elif kind == "bullets":
            pdf.set_font("Arial", "", 10)
            for item in data:
                pdf.set_x(pdf.l_margin + 3)
                pdf.cell(5, 5.2, "•")
                pdf.multi_cell(width - 8, 5.2, item, align="L", new_x="LMARGIN", new_y="NEXT")
                pdf.ln(0.8)
            pdf.ln(1.5)
        elif kind == "conf":
            title, text = data
            pdf.set_fill_color(253, 236, 234)
            pdf.set_draw_color(192, 57, 43)
            pdf.set_font("Arial", "B", 9.5)
            pdf.set_text_color(192, 57, 43)
            pdf.multi_cell(width, 6, "  " + title, border="LTR", fill=True, new_x="LMARGIN", new_y="NEXT")
            pdf.set_font("Arial", "", 10)
            pdf.set_text_color(0, 0, 0)
            pdf.multi_cell(width, 5.2, text, align="L", border="LBR", fill=True, padding=(1, 3, 3, 3),
                           new_x="LMARGIN", new_y="NEXT")
            pdf.ln(3)

    out = OUT_DIR / spec["filename"]
    pdf.output(str(out))
    return out


if __name__ == "__main__":
    for lang in ("sv", "en"):
        print("wrote", render(lang))
