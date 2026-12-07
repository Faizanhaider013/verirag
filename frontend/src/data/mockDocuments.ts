import type { VeriDocument } from "@/types";

// Realistic but entirely synthetic sample documents.
// NOTE: These are mock records for the prototype UI only — no real documents,
// hashes, or blockchain transactions are involved.

const SEED_DOCUMENTS: VeriDocument[] = [
  {
    id: "DOC-1042",
    name: "Data_Retention_Policy.pdf",
    type: "PDF",
    category: "Policy",
    description:
      "Organization-wide policy defining retention periods for records, backups, and personal data.",
    version: "1.2",
    uploadedBy: "M. Faizan Haider",
    uploaderWallet: "0x7A3fC2e9B1d4A8b6F0c5E21d7b9A4c3E2f1D0a9B",
    uploadedAt: "2026-10-28T09:14:00Z",
    sizeKb: 842,
    hash: "0x9f2c1a7e4b8d60f3a1c5e9b27d4f8a0c6e3b1d9f2a4c7e0b85d1f6a3c9e2b7d04",
    status: "verified",
    txId: "0x41d9c7a2e8b53f0169c4a7de2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f1",
    blockNumber: 184562,
    versionHistory: [
      {
        version: "1.0",
        hash: "0x3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d",
        uploadedAt: "2026-08-02T11:02:00Z",
        txId: "0x12ab34cd56ef7890a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0",
        note: "Initial approved release",
      },
      {
        version: "1.1",
        hash: "0x7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c",
        uploadedAt: "2026-09-19T15:40:00Z",
        txId: "0x9087fedcba6543210fedcba9876543210abcdef1234567890fedcba098765432",
        note: "Clarified backup retention clause",
      },
      {
        version: "1.2",
        hash: "0x9f2c1a7e4b8d60f3a1c5e9b27d4f8a0c6e3b1d9f2a4c7e0b85d1f6a3c9e2b7d04",
        uploadedAt: "2026-10-28T09:14:00Z",
        txId: "0x41d9c7a2e8b53f0169c4a7de2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f1",
        note: "Added GDPR alignment section",
      },
    ],
  },
  {
    id: "DOC-1038",
    name: "Employee_Code_of_Conduct.pdf",
    type: "PDF",
    category: "HR",
    description:
      "Standards of professional behavior, ethics, and conflict-of-interest rules for all staff.",
    version: "3.0",
    uploadedBy: "Shehzaib Mirza",
    uploaderWallet: "0x5B2eA1c8D7f3049a6b1C8e2d9f4a7b0C3e6D1a8F",
    uploadedAt: "2026-10-21T13:05:00Z",
    sizeKb: 1180,
    hash: "0x2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b",
    status: "verified",
    txId: "0x83f0169c4a7de2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b",
    blockNumber: 183901,
    versionHistory: [
      {
        version: "2.0",
        hash: "0xf6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7e05b8d1",
        uploadedAt: "2026-06-11T10:20:00Z",
        txId: "0xabcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789",
        note: "Annual revision",
      },
      {
        version: "3.0",
        hash: "0x2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b",
        uploadedAt: "2026-10-21T13:05:00Z",
        txId: "0x83f0169c4a7de2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b",
        note: "Added remote-work conduct section",
      },
    ],
  },
  {
    id: "DOC-1031",
    name: "Incident_Response_Plan.docx",
    type: "DOCX",
    category: "Security",
    description:
      "Procedures for detecting, reporting, and responding to security incidents and data breaches.",
    version: "2.1",
    uploadedBy: "Hassan Mujtaba",
    uploaderWallet: "0x9C4dB7a2E1f80356b9C2a7d4e1f8b0A5c3D6e9F2",
    uploadedAt: "2026-10-14T08:48:00Z",
    sizeKb: 655,
    hash: "0xc6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8",
    status: "modified",
    txId: "0x169c4a7de2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0",
    blockNumber: 182440,
    versionHistory: [
      {
        version: "2.0",
        hash: "0x05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7e",
        uploadedAt: "2026-07-30T09:00:00Z",
        txId: "0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        note: "Initial approved plan",
      },
      {
        version: "2.1",
        hash: "0xc6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8",
        uploadedAt: "2026-10-14T08:48:00Z",
        txId: "0x169c4a7de2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0",
        note: "Updated escalation contacts",
      },
    ],
  },
  {
    id: "DOC-1025",
    name: "Vendor_Master_Agreement.pdf",
    type: "PDF",
    category: "Legal",
    description:
      "Standard contractual terms governing third-party vendor engagements and SLAs.",
    version: "1.0",
    uploadedBy: "Ali Zain",
    uploaderWallet: "0x3E6d1A8f5B2eA1c8D7f3049a6b1C8e2d9f4a7b0C",
    uploadedAt: "2026-10-05T16:30:00Z",
    sizeKb: 2048,
    hash: "0x70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b",
    status: "verified",
    txId: "0x4a7de2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c",
    blockNumber: 181002,
    versionHistory: [
      {
        version: "1.0",
        hash: "0x70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b",
        uploadedAt: "2026-10-05T16:30:00Z",
        txId: "0x4a7de2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c",
        note: "Initial approved agreement",
      },
    ],
  },
  {
    id: "DOC-1019",
    name: "Clinical_SOP_Sample_Handling.pdf",
    type: "PDF",
    category: "SOP",
    description:
      "Standard operating procedure for collection, labeling, and storage of laboratory samples.",
    version: "4.2",
    uploadedBy: "M. Faizan Haider",
    uploaderWallet: "0x7A3fC2e9B1d4A8b6F0c5E21d7b9A4c3E2f1D0a9B",
    uploadedAt: "2026-09-27T07:12:00Z",
    sizeKb: 934,
    hash: "0xb4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927",
    status: "verified",
    txId: "0xde2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7",
    blockNumber: 179771,
    versionHistory: [
      {
        version: "4.1",
        hash: "0x8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a",
        uploadedAt: "2026-05-18T12:00:00Z",
        txId: "0xfedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210",
      },
      {
        version: "4.2",
        hash: "0xb4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927",
        uploadedAt: "2026-09-27T07:12:00Z",
        txId: "0xde2b8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7",
        note: "Updated cold-chain thresholds",
      },
    ],
  },
  {
    id: "DOC-1013",
    name: "Information_Security_Policy.txt",
    type: "TXT",
    category: "Security",
    description:
      "High-level information security policy covering access control and acceptable use.",
    version: "2.3",
    uploadedBy: "Shehzaib Mirza",
    uploaderWallet: "0x5B2eA1c8D7f3049a6b1C8e2d9f4a7b0C3e6D1a8F",
    uploadedAt: "2026-09-15T10:55:00Z",
    sizeKb: 48,
    hash: "0xa4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9",
    status: "modified",
    txId: "0xb8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2",
    blockNumber: 178330,
    versionHistory: [
      {
        version: "2.3",
        hash: "0xa4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9",
        uploadedAt: "2026-09-15T10:55:00Z",
        txId: "0xb8f14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2",
        note: "Initial approved release",
      },
    ],
  },
  {
    id: "DOC-1007",
    name: "Expense_Reimbursement_Guidelines.docx",
    type: "DOCX",
    category: "Finance",
    description:
      "Rules and limits for claiming business expenses and the approval workflow.",
    version: "1.4",
    uploadedBy: "Ali Zain",
    uploaderWallet: "0x3E6d1A8f5B2eA1c8D7f3049a6b1C8e2d9f4a7b0C",
    uploadedAt: "2026-09-03T14:22:00Z",
    sizeKb: 410,
    hash: "0x135ecf927b4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60",
    status: "verified",
    txId: "0x14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2b8f",
    blockNumber: 176980,
    versionHistory: [
      {
        version: "1.4",
        hash: "0x135ecf927b4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60",
        uploadedAt: "2026-09-03T14:22:00Z",
        txId: "0x14c0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2b8f",
        note: "Raised per-diem limit",
      },
    ],
  },
  {
    id: "DOC-1001",
    name: "Business_Continuity_Plan.pdf",
    type: "PDF",
    category: "Operations",
    description:
      "Plan for maintaining critical operations during and after a disruptive event.",
    version: "1.1",
    uploadedBy: "Hassan Mujtaba",
    uploaderWallet: "0x9C4dB7a2E1f80356b9C2a7d4e1f8b0A5c3D6e9F2",
    uploadedAt: "2026-08-22T09:40:00Z",
    sizeKb: 1536,
    hash: "0xcf927b4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135e",
    status: "verified",
    txId: "0x0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2b8f14c",
    blockNumber: 174551,
    versionHistory: [
      {
        version: "1.0",
        hash: "0x27b4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf9",
        uploadedAt: "2026-04-10T08:00:00Z",
        txId: "0x2222222222222222222222222222222222222222222222222222222222222222",
      },
      {
        version: "1.1",
        hash: "0xcf927b4d0a8c6e3f1b2d9a4c7e05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135e",
        uploadedAt: "2026-08-22T09:40:00Z",
        txId: "0x0937ab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2b8f14c",
        note: "Refreshed contact tree",
      },
    ],
  },
  {
    id: "DOC-0994",
    name: "Privacy_Notice_Customers.pdf",
    type: "PDF",
    category: "Legal",
    description:
      "External privacy notice describing how customer personal data is collected and used.",
    version: "2.0",
    uploadedBy: "M. Faizan Haider",
    uploaderWallet: "0x7A3fC2e9B1d4A8b6F0c5E21d7b9A4c3E2f1D0a9B",
    uploadedAt: "2026-08-09T11:30:00Z",
    sizeKb: 720,
    hash: "0xd1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7e05b8",
    status: "verified",
    txId: "0xab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2b8f14c0937",
    blockNumber: 172110,
    versionHistory: [
      {
        version: "2.0",
        hash: "0xd1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7e05b8",
        uploadedAt: "2026-08-09T11:30:00Z",
        txId: "0xab6e5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2b8f14c0937",
        note: "Updated for new processor",
      },
    ],
  },
  {
    id: "DOC-0988",
    name: "Onboarding_Checklist.txt",
    type: "TXT",
    category: "HR",
    description: "Step-by-step checklist for onboarding new employees in their first week.",
    version: "1.0",
    uploadedBy: "Shehzaib Mirza",
    uploaderWallet: "0x5B2eA1c8D7f3049a6b1C8e2d9f4a7b0C3e6D1a8F",
    uploadedAt: "2026-07-26T09:05:00Z",
    sizeKb: 22,
    hash: "0xe05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7",
    status: "verified",
    txId: "0xe5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2b8f14c0937ab6",
    blockNumber: 169884,
    versionHistory: [
      {
        version: "1.0",
        hash: "0xe05b8d1f6a3c9e2b70d3a1f9c7e2b4d8a60135ecf927b4d0a8c6e3f1b2d9a4c7",
        uploadedAt: "2026-07-26T09:05:00Z",
        txId: "0xe5d2c81f4a60b9e37d5a2c08f141d9c7a2e8b53f0169c4a7de2b8f14c0937ab6",
        note: "Initial approved release",
      },
    ],
  },
];

// Documents registered through the Register flow are real uploads, so unlike
// the seed data above they need to survive a page reload or a new tab — a
// plain in-memory array was silently losing them the moment the app
// refreshed. Persist just the registered subset to localStorage and merge it
// back in ahead of the seed documents on every load.
const STORAGE_KEY = "verirag:registered-documents";

function loadRegisteredDocuments(): VeriDocument[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as VeriDocument[]) : [];
  } catch {
    return [];
  }
}

function saveRegisteredDocuments(docs: VeriDocument[]) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
  } catch {
    // Storage unavailable (quota, private mode, etc.) — fall back to in-memory only.
  }
}

export const mockDocuments: VeriDocument[] = [
  ...loadRegisteredDocuments(),
  ...SEED_DOCUMENTS,
];

export const documentCategories = Array.from(
  new Set(mockDocuments.map((d) => d.category)),
).sort();

const seedIds = new Set(SEED_DOCUMENTS.map((d) => d.id));

/** Adds a newly registered document to the mock library and persists it. */
export function registerDocument(doc: VeriDocument) {
  mockDocuments.unshift(doc);
  if (!documentCategories.includes(doc.category)) {
    documentCategories.push(doc.category);
    documentCategories.sort();
  }
  saveRegisteredDocuments(mockDocuments.filter((d) => !seedIds.has(d.id)));
}
