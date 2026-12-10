import type { AppLanguage, Level, Report, Trend } from "@/types";
import { carryKpiHistory } from "@/lib/kpiHistory";
import { normalizeReport } from "@/lib/reportFactory";

/*
 * Four quarters of an invented company's board reports, so the app can be
 * tried without typing a report first. Loaded on request from the empty
 * dashboard. Everything in here is made up.
 */

const QUARTERS = 4;
/** Marks demo reports, so loading them twice replaces rather than doubles them. */
export const DEMO_ID_PREFIX = "demo-";

interface RiskStory {
  name: string;
  description: string;
  mitigation: string;
  owner: string;
  impact: Level;
  /** Likelihood and trend per quarter, oldest first; null while the risk is not on the list yet. */
  course: ([Level, Trend] | null)[];
}

interface Texts {
  presenter: string;
  participants: string[];
  highlights: string[];
  summaries: string[];
  risks: RiskStory[];
  threats: [string, string, "more" | "stable" | "less"][];
  kpis: { name: string; unit: string; values: number[]; target: number; direction: "higher" | "lower"; explanation: string }[];
  incidents: { quarter: number; title: string; severity: Level; businessImpact: string; outcome: string; lessonsLearned: string }[];
  process: [string, string][];
  human: [string, string][];
  technology: [string, string][];
  initiatives: { name: string; progress: number[]; status: ("on-track" | "at-risk" | "delayed" | "not-started")[]; note: string; blockers?: string }[];
  outlook: string;
  emerging: [string, Level][];
  decisions: { quarter: number; title: string; rationale: string; impact: string }[];
}

const EN: Texts = {
  presenter: "Head of Information Security",
  participants: ["CEO", "CFO", "Head of IT", "Head of Operations"],
  highlights: [
    "Baseline established: detection is slow and patching is behind target.",
    "Steady progress; MFA rollout started, ransomware exposure remains high.",
    "Restore tests passed and ransomware exposure is falling.",
    "Posture is improving. Supplier risk is now the main concern.",
  ],
  summaries: [
    "This is the first report in the new format. Detection of attacks takes too long and one in three critical patches misses the 14-day target. The security programme for the year has been approved and staffed.",
    "The multi-factor rollout has started with administrators and finance. Phishing simulations show a clear improvement. Ransomware remains the largest risk until the segmentation of the plant networks is complete.",
    "Quarterly restore tests succeeded for all critical systems, and the plant networks are now separated from the office network. A cloud storage misconfiguration was found in an internal review and closed before any data was exposed.",
    "The overall risk position improved again this quarter. Two suppliers reported security breaches, which raises the likelihood of an attack through a supplier. The identity programme needs a budget decision to stay on schedule.",
  ],
  risks: [
    {
      name: "Ransomware on production systems",
      description: "Encryption of plant and office systems would halt operations for several days.",
      mitigation: "Offline backups, network segmentation, quarterly restore tests",
      owner: "CISO",
      impact: "critical",
      course: [["high", "stable"], ["high", "stable"], ["medium", "improving"], ["medium", "improving"]],
    },
    {
      name: "Supplier compromise",
      description: "An attacker reaches our systems through a supplier's remote access or software.",
      mitigation: "Security assessments of key suppliers, contract clauses, restricted remote access",
      owner: "Head of Procurement",
      impact: "high",
      course: [["medium", "stable"], ["medium", "stable"], ["medium", "stable"], ["high", "worsening"]],
    },
    {
      name: "Phishing and credential theft",
      description: "Stolen passwords remain the most common way into the company.",
      mitigation: "Multi-factor authentication, awareness training, phishing simulations",
      owner: "Head of IT",
      impact: "medium",
      course: [["critical", "stable"], ["high", "improving"], ["high", "improving"], ["high", "stable"]],
    },
    {
      name: "Legacy systems without security updates",
      description: "Three control systems no longer receive patches from the manufacturer.",
      mitigation: "Isolation in a separate network zone, replacement planned for next year",
      owner: "Head of Operations",
      impact: "medium",
      course: [["medium", "stable"], ["medium", "stable"], ["medium", "stable"], ["medium", "stable"]],
    },
    {
      name: "Data leakage by insiders",
      description: "Customer and contract data leave the company by mistake or on purpose.",
      mitigation: "Access reviews twice a year, data loss prevention pilot",
      owner: "CISO",
      impact: "high",
      course: [["low", "stable"], ["low", "stable"], ["low", "stable"], ["low", "stable"]],
    },
    {
      name: "Cloud misconfiguration",
      description: "Wrongly configured cloud services expose data to the internet.",
      mitigation: "Automated configuration checks, review of all storage accounts",
      owner: "Head of IT",
      impact: "medium",
      course: [null, null, ["medium", "worsening"], ["medium", "improving"]],
    },
  ],
  threats: [
    ["AI-written phishing", "Convincing messages in flawless language, also by phone with cloned voices.", "more"],
    ["Attacks on suppliers in our sector", "Three comparable companies were hit through a service provider.", "more"],
    ["Ransomware groups", "Fewer but more targeted attacks, with data theft before encryption.", "stable"],
    ["Mass malware by email", "Filtered reliably; hardly reaches employees any more.", "less"],
  ],
  kpis: [
    { name: "Phishing click rate", unit: "%", values: [9, 7.5, 6.1, 4.2], target: 5, direction: "lower", explanation: "Share of employees who click a link in our simulated phishing emails." },
    { name: "Critical patches within 14 days", unit: "%", values: [71, 80, 84, 88], target: 95, direction: "higher", explanation: "Share of critical security updates installed within two weeks of release." },
    { name: "Mean time to detect", unit: "h", values: [14, 11, 9, 6], target: 4, direction: "lower", explanation: "Average time from the start of an attack until we notice it." },
    { name: "MFA coverage", unit: "%", values: [60, 74, 81, 93], target: 100, direction: "higher", explanation: "Share of user accounts protected by a second factor at sign-in." },
    { name: "Key suppliers assessed", unit: "%", values: [20, 35, 48, 55], target: 80, direction: "higher", explanation: "Share of critical suppliers with a completed security assessment." },
  ],
  incidents: [
    { quarter: 0, title: "Malware on a field laptop", severity: "low", businessImpact: "One device unusable for two days.", outcome: "Reinstalled; no spread to the network.", lessonsLearned: "Local administrator rights were removed on all field devices." },
    { quarter: 1, title: "Stolen mailbox password", severity: "medium", businessImpact: "An employee's mailbox was read by a third party for about six hours.", outcome: "Password reset, sessions closed, affected contacts informed.", lessonsLearned: "The MFA rollout was brought forward for all mailboxes." },
    { quarter: 2, title: "Openly accessible cloud storage", severity: "medium", businessImpact: "Internal project documents were reachable without sign-in for eleven days.", outcome: "Access closed. The logs show no access from outside.", lessonsLearned: "New storage accounts are now checked automatically every night." },
    { quarter: 3, title: "Compromised supplier mailbox", severity: "high", businessImpact: "A forged invoice over CHF 48'000 with changed bank details reached accounting.", outcome: "No loss: the payment was stopped by the four-eyes check.", lessonsLearned: "Changed bank details are now always confirmed by phone." },
    { quarter: 3, title: "Stolen laptop", severity: "low", businessImpact: "One encrypted device lost on a business trip.", outcome: "Remotely wiped; no data exposed.", lessonsLearned: "" },
  ],
  process: [
    ["Incident response plan tested", "Tabletop exercise with the executive team; decision paths are clear."],
    ["Supplier assessments", "Security questionnaire is now part of every new contract."],
  ],
  human: [
    ["Awareness training completed by 96%", "New e-learning with short monthly units."],
    ["Security contact in every department", "Twelve volunteers trained as first point of contact."],
  ],
  technology: [
    ["Endpoint detection rolled out", "All servers and workstations are monitored around the clock."],
    ["Plant networks separated", "Production and office networks communicate through controlled gateways only."],
  ],
  initiatives: [
    { name: "Identity and access programme", progress: [5, 20, 35, 45], status: ["on-track", "on-track", "on-track", "at-risk"], note: "MFA rollout nearly complete; privileged access management is waiting for budget.", blockers: "Budget for phase 2 not yet approved" },
    { name: "Network segmentation", progress: [10, 35, 60, 85], status: ["on-track", "on-track", "on-track", "on-track"], note: "Plant networks done; two branch sites remain." },
    { name: "Security operations centre", progress: [0, 10, 25, 30], status: ["not-started", "on-track", "on-track", "delayed"], note: "The service provider's onboarding is six weeks late." },
    { name: "Backup and recovery", progress: [40, 60, 90, 100], status: ["on-track", "on-track", "on-track", "on-track"], note: "All critical systems restore within the agreed time." },
  ],
  outlook: "New regulation will require documented security training for board members from next year. We expect pressure on suppliers to continue and plan to assess the remaining key suppliers by mid-year.",
  emerging: [
    ["Voice cloning used for payment fraud", "high"],
    ["Stricter reporting duties for incidents", "medium"],
    ["Migration to quantum-safe encryption", "low"],
  ],
  decisions: [
    { quarter: 0, title: "Approve the security programme for the year", rationale: "Bundles the measures from the last audit into four initiatives.", impact: "Without approval the audit findings stay open." },
    { quarter: 3, title: "Approve CHF 350'000 for phase 2 of the identity programme", rationale: "Closes the largest remaining finding from the last audit.", impact: "Without it, protection of administrator accounts slips by a year." },
    { quarter: 3, title: "Make security assessments mandatory for key suppliers", rationale: "Two suppliers were breached this quarter; assessments are voluntary so far.", impact: "About 30 suppliers must be assessed before their contracts are renewed." },
  ],
};

const DE: Texts = {
  presenter: "Leiterin Informationssicherheit",
  participants: ["CEO", "CFO", "Leiter IT", "Leiter Betrieb"],
  highlights: [
    "Ausgangslage erfasst: Angriffe werden zu spät erkannt, das Patchen liegt hinter dem Ziel.",
    "Stetiger Fortschritt; MFA-Einführung gestartet, Ransomware-Risiko bleibt hoch.",
    "Wiederherstellungstests bestanden, das Ransomware-Risiko sinkt.",
    "Die Sicherheitslage verbessert sich. Lieferanten sind neu das grösste Risiko.",
  ],
  summaries: [
    "Dies ist der erste Bericht im neuen Format. Angriffe werden zu spät erkannt, und jedes dritte kritische Update verfehlt die Frist von 14 Tagen. Das Sicherheitsprogramm für das Jahr ist genehmigt und personell besetzt.",
    "Die Einführung der Mehr-Faktor-Anmeldung hat bei Administratoren und in der Finanzabteilung begonnen. Die Phishing-Simulationen zeigen eine klare Verbesserung. Ransomware bleibt das grösste Risiko, bis die Trennung der Anlagennetze abgeschlossen ist.",
    "Die quartalsweisen Wiederherstellungstests waren für alle kritischen Systeme erfolgreich, und die Anlagennetze sind jetzt vom Büronetz getrennt. Eine Fehlkonfiguration eines Cloud-Speichers wurde in einer internen Prüfung entdeckt und behoben, bevor Daten abflossen.",
    "Die Risikolage hat sich in diesem Quartal erneut verbessert. Zwei Lieferanten meldeten Sicherheitsvorfälle, was einen Angriff über einen Lieferanten wahrscheinlicher macht. Das Identitätsprogramm braucht einen Budgetentscheid, um im Zeitplan zu bleiben.",
  ],
  risks: [
    {
      name: "Ransomware auf Produktionssystemen",
      description: "Eine Verschlüsselung von Anlagen- und Bürosystemen würde den Betrieb für mehrere Tage stilllegen.",
      mitigation: "Offline-Backups, Netzwerksegmentierung, quartalsweise Wiederherstellungstests",
      owner: "CISO",
      impact: "critical",
      course: EN.risks[0].course,
    },
    {
      name: "Kompromittierter Lieferant",
      description: "Ein Angreifer gelangt über den Fernzugriff oder die Software eines Lieferanten in unsere Systeme.",
      mitigation: "Sicherheitsprüfungen der wichtigsten Lieferanten, Vertragsklauseln, eingeschränkter Fernzugriff",
      owner: "Leiter Einkauf",
      impact: "high",
      course: EN.risks[1].course,
    },
    {
      name: "Phishing und Passwortdiebstahl",
      description: "Gestohlene Passwörter bleiben der häufigste Weg ins Unternehmen.",
      mitigation: "Mehr-Faktor-Anmeldung, Sensibilisierung, Phishing-Simulationen",
      owner: "Leiter IT",
      impact: "medium",
      course: EN.risks[2].course,
    },
    {
      name: "Altsysteme ohne Sicherheitsupdates",
      description: "Drei Steuerungssysteme erhalten vom Hersteller keine Updates mehr.",
      mitigation: "Abschottung in einer eigenen Netzwerkzone, Ersatz im nächsten Jahr geplant",
      owner: "Leiter Betrieb",
      impact: "medium",
      course: EN.risks[3].course,
    },
    {
      name: "Datenabfluss durch Mitarbeitende",
      description: "Kunden- und Vertragsdaten verlassen das Unternehmen versehentlich oder absichtlich.",
      mitigation: "Berechtigungsprüfungen zweimal jährlich, Pilot für Data Loss Prevention",
      owner: "CISO",
      impact: "high",
      course: EN.risks[4].course,
    },
    {
      name: "Fehlkonfiguration in der Cloud",
      description: "Falsch konfigurierte Cloud-Dienste machen Daten im Internet zugänglich.",
      mitigation: "Automatische Konfigurationsprüfungen, Kontrolle aller Speicherkonten",
      owner: "Leiter IT",
      impact: "medium",
      course: EN.risks[5].course,
    },
  ],
  threats: [
    ["KI-generiertes Phishing", "Überzeugende Nachrichten in fehlerfreier Sprache, auch am Telefon mit geklonten Stimmen.", "more"],
    ["Angriffe auf Lieferanten unserer Branche", "Drei vergleichbare Unternehmen wurden über einen Dienstleister angegriffen.", "more"],
    ["Ransomware-Gruppen", "Weniger, aber gezieltere Angriffe, mit Datendiebstahl vor der Verschlüsselung.", "stable"],
    ["Massen-Malware per E-Mail", "Wird zuverlässig gefiltert und erreicht die Mitarbeitenden kaum noch.", "less"],
  ],
  kpis: [
    { ...EN.kpis[0], name: "Phishing-Klickrate", explanation: "Anteil der Mitarbeitenden, die in unseren simulierten Phishing-Mails auf einen Link klicken." },
    { ...EN.kpis[1], name: "Kritische Patches innert 14 Tagen", explanation: "Anteil der kritischen Sicherheitsupdates, die innert zwei Wochen nach Erscheinen installiert sind." },
    { ...EN.kpis[2], name: "Mittlere Erkennungszeit", explanation: "Durchschnittliche Zeit vom Beginn eines Angriffs, bis wir ihn bemerken." },
    { ...EN.kpis[3], name: "MFA-Abdeckung", explanation: "Anteil der Benutzerkonten, die bei der Anmeldung durch einen zweiten Faktor geschützt sind." },
    { ...EN.kpis[4], name: "Geprüfte Schlüssellieferanten", explanation: "Anteil der kritischen Lieferanten mit abgeschlossener Sicherheitsprüfung." },
  ],
  incidents: [
    { quarter: 0, title: "Malware auf einem Aussendienst-Laptop", severity: "low", businessImpact: "Ein Gerät war zwei Tage nicht nutzbar.", outcome: "Neu aufgesetzt; keine Ausbreitung im Netzwerk.", lessonsLearned: "Lokale Administratorrechte wurden auf allen Aussendienstgeräten entfernt." },
    { quarter: 1, title: "Gestohlenes Postfach-Passwort", severity: "medium", businessImpact: "Das Postfach einer Mitarbeiterin wurde rund sechs Stunden von Dritten gelesen.", outcome: "Passwort zurückgesetzt, Sitzungen beendet, betroffene Kontakte informiert.", lessonsLearned: "Die MFA-Einführung wurde für alle Postfächer vorgezogen." },
    { quarter: 2, title: "Offen zugänglicher Cloud-Speicher", severity: "medium", businessImpact: "Interne Projektunterlagen waren elf Tage ohne Anmeldung erreichbar.", outcome: "Zugang geschlossen. Die Protokolle zeigen keinen Zugriff von aussen.", lessonsLearned: "Neue Speicherkonten werden jetzt jede Nacht automatisch geprüft." },
    { quarter: 3, title: "Kompromittiertes Postfach eines Lieferanten", severity: "high", businessImpact: "Eine gefälschte Rechnung über CHF 48'000 mit geänderter Bankverbindung erreichte die Buchhaltung.", outcome: "Kein Schaden: Die Zahlung wurde durch das Vier-Augen-Prinzip gestoppt.", lessonsLearned: "Geänderte Bankverbindungen werden neu immer telefonisch bestätigt." },
    { quarter: 3, title: "Gestohlener Laptop", severity: "low", businessImpact: "Ein verschlüsseltes Gerät ging auf einer Geschäftsreise verloren.", outcome: "Aus der Ferne gelöscht; keine Daten offengelegt.", lessonsLearned: "" },
  ],
  process: [
    ["Notfallplan getestet", "Planspiel mit der Geschäftsleitung; die Entscheidungswege sind klar."],
    ["Lieferantenprüfungen", "Der Sicherheitsfragebogen ist neu Teil jedes neuen Vertrags."],
  ],
  human: [
    ["Schulung von 96% abgeschlossen", "Neues E-Learning mit kurzen monatlichen Einheiten."],
    ["Ansprechperson in jeder Abteilung", "Zwölf Freiwillige als erste Anlaufstelle ausgebildet."],
  ],
  technology: [
    ["Angriffserkennung auf allen Geräten", "Alle Server und Arbeitsplätze werden rund um die Uhr überwacht."],
    ["Anlagennetze getrennt", "Produktions- und Büronetz kommunizieren nur noch über kontrollierte Übergänge."],
  ],
  initiatives: [
    { ...EN.initiatives[0], name: "Identitäts- und Zugriffsprogramm", note: "MFA-Einführung fast abgeschlossen; die Verwaltung privilegierter Zugänge wartet auf das Budget.", blockers: "Budget für Phase 2 noch nicht genehmigt" },
    { ...EN.initiatives[1], name: "Netzwerksegmentierung", note: "Anlagennetze erledigt; zwei Aussenstandorte fehlen noch." },
    { ...EN.initiatives[2], name: "Security Operations Center", note: "Die Anbindung durch den Dienstleister ist sechs Wochen im Verzug." },
    { ...EN.initiatives[3], name: "Backup und Wiederherstellung", note: "Alle kritischen Systeme lassen sich in der vereinbarten Zeit wiederherstellen." },
  ],
  outlook: "Neue Vorschriften verlangen ab nächstem Jahr eine dokumentierte Sicherheitsschulung für Verwaltungsratsmitglieder. Wir rechnen mit anhaltendem Druck auf Lieferanten und wollen die übrigen Schlüssellieferanten bis Mitte Jahr prüfen.",
  emerging: [
    ["Geklonte Stimmen für Zahlungsbetrug", "high"],
    ["Strengere Meldepflichten für Vorfälle", "medium"],
    ["Umstellung auf quantensichere Verschlüsselung", "low"],
  ],
  decisions: [
    { quarter: 0, title: "Sicherheitsprogramm für das Jahr genehmigen", rationale: "Bündelt die Massnahmen aus der letzten Revision in vier Initiativen.", impact: "Ohne Genehmigung bleiben die Feststellungen der Revision offen." },
    { quarter: 3, title: "CHF 350'000 für Phase 2 des Identitätsprogramms genehmigen", rationale: "Schliesst die grösste verbleibende Feststellung aus der letzten Revision.", impact: "Ohne Budget verzögert sich der Schutz der Administratorkonten um ein Jahr." },
    { quarter: 3, title: "Sicherheitsprüfungen für Schlüssellieferanten verbindlich machen", rationale: "Zwei Lieferanten hatten in diesem Quartal einen Vorfall; die Prüfungen sind bisher freiwillig.", impact: "Rund 30 Lieferanten müssen vor der Vertragsverlängerung geprüft werden." },
  ],
};

/** The last four quarters up to and including the one `date` falls in, oldest first. */
export function demoPeriods(date: Date): { quarter: string; year: number }[] {
  const index = date.getFullYear() * 4 + Math.floor(date.getMonth() / 3);
  return Array.from({ length: QUARTERS }, (_, i) => {
    const value = index - (QUARTERS - 1 - i);
    return { quarter: `Q${(value % 4) + 1}`, year: Math.floor(value / 4) };
  });
}

function kpiTrend(values: number[], q: number): "up" | "down" | "stable" {
  const delta = q === 0 ? 0 : values[q] - values[q - 1];
  return delta > 0 ? "up" : delta < 0 ? "down" : "stable";
}

/** The demo reports in the given language, oldest first. */
export function createDemoReports(lang: AppLanguage, createdBy: string, date = new Date()): Report[] {
  const texts = lang === "de" ? DE : EN;
  const now = date.toISOString();
  const reports: Report[] = [];
  demoPeriods(date).forEach(({ quarter, year }, q) => {
    const report = normalizeReport({
      id: `${DEMO_ID_PREFIX}${year}-${quarter.toLowerCase()}`,
      quarter,
      year,
      createdAt: now,
      updatedAt: now,
      createdBy,
      presenter: texts.presenter,
      participants: texts.participants,
      hideEmptySlides: true,
      explainKpis: q === QUARTERS - 1,
      executiveSummaryHighlight: texts.highlights[q],
      executiveSummary: texts.summaries[q],
      topRisks: texts.risks.flatMap(({ course, impact, ...risk }) => {
        const state = course[q];
        return state ? [{ ...risk, businessImpact: impact, likelihood: state[0], trend: state[1] }] : [];
      }),
      threatLandscape: texts.threats.slice(0, 2 + Math.min(q, 2)).map(([text, detail, trend]) => ({ text, detail, trend })),
      kpis: texts.kpis.map(({ values, target, ...kpi }) => ({
        ...kpi,
        value: values[q],
        targetValue: target,
        trend: kpiTrend(values, q),
        historicalData: [],
      })),
      incidents: texts.incidents.filter((incident) => incident.quarter === q).map((incident) => ({ ...incident, quarter })),
      processItems: texts.process.slice(0, q < 2 ? 1 : 2).map(([text, detail]) => ({ text, detail, trend: "more" })),
      humanItems: texts.human.slice(0, q < 2 ? 1 : 2).map(([text, detail]) => ({ text, detail, trend: "more" })),
      technologyItems: texts.technology.slice(0, q < 2 ? 1 : 2).map(([text, detail]) => ({ text, detail, trend: "more" })),
      initiatives: texts.initiatives.map(({ progress, status, note, blockers, ...initiative }) => ({
        ...initiative,
        progress: progress[q],
        status: status[q],
        statusNote: q === QUARTERS - 1 ? note : "",
        blockers: q === QUARTERS - 1 ? blockers : "",
      })),
      outlook: texts.outlook,
      emergingRisks: texts.emerging.slice(0, 1 + Math.min(q, 2)).map(([description, impact]) => ({ description, impact })),
      decisionsRequired: texts.decisions.filter((decision) => decision.quarter === q),
    });
    // Each report carries the values of the quarters before it, as a real series of reports would.
    report.kpis = carryKpiHistory(report.kpis, report, reports).kpis;
    reports.push(report);
  });
  return reports;
}
