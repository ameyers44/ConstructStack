// @ts-nocheck
import { db } from "./index.js";
import { companies } from "./schema/companies.js";
import { users } from "./schema/users.js";
import { employees } from "./schema/employees.js";
import { projects } from "./schema/projects.js";
import { projectAssignments } from "./schema/projects.js";
import { jobCostCodes } from "./schema/job-cost-codes.js";
import { timeEntries } from "./schema/time-entries.js";
import { invoices, invoiceLineItems } from "./schema/invoices.js";
import { estimates, estimateLineItems } from "./schema/estimates.js";
import { hrDocuments } from "./schema/hr-documents.js";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";



async function seed() {
  console.log("🌱 Seeding ConstructStack demo data...\n");

  // ─── Company ───
  const companyId = uuidv4();
  await db.insert(companies).values({
    id: companyId,
    name: "BuildRight Construction Co.",
    slug: "buildright-construction",
    address: "1234 Contractor Way, Suite 200",
    phone: "(555) 123-4567",
    email: "admin@buildright.com",
    taxId: "XX-XXXXXXX",
    laborBurdenMultiplier: "1.25",
    defaultOvertimeMultiplier: "1.5",
  } as any);
  console.log("✅ Company: BuildRight Construction Co.");

  // ─── Admin User ───
  const adminId = uuidv4();
  const passwordHash = await bcrypt.hash("demo1234", 12);
  await db.insert(users).values({
    id: adminId,
    companyId,
    email: "admin@buildright.com",
    passwordHash,
    firstName: "Sarah",
    lastName: "Johnson",
    role: "admin",
    isActive: true,
  } as any);
  console.log("✅ Admin: admin@buildright.com / demo1234");

  // ─── Employees ───
  const employeeData = [
    { code: "EMP-001", fn: "Mike", ln: "Torres", role: "Foreman", type: "hourly", rate: "45.00", rateType: "hourly", ot: true, gps: true },
    { code: "EMP-002", fn: "Carlos", ln: "Garcia", role: "Carpenter", type: "hourly", rate: "32.00", rateType: "hourly", ot: true, gps: true },
    { code: "EMP-003", fn: "James", ln: "Wilson", role: "Electrician", type: "hourly", rate: "38.00", rateType: "hourly", ot: true, gps: true },
    { code: "EMP-004", fn: "Lisa", ln: "Chen", role: "Project Manager", type: "salary", rate: "95000.00", rateType: "annual", ot: false, gps: false },
    { code: "EMP-005", fn: "Dave", ln: "Martinez", role: "Laborer", type: "hourly", rate: "25.00", rateType: "hourly", ot: true, gps: true },
    { code: "EMP-006", fn: "Robert", ln: "Kim", role: "Subcontractor", type: "subcontractor", rate: "65.00", rateType: "hourly", ot: false, gps: true },
  ];

  const employeeIds: string[] = [];
  for (const emp of employeeData) {
    const empId = uuidv4();
    employeeIds.push(empId);
    await db.insert(employees).values({
      id: empId,
      companyId,
      employeeCode: emp.code,
      firstName: emp.fn,
      lastName: emp.ln,
      email: `${emp.fn.toLowerCase()}.${emp.ln.toLowerCase()}@buildright.com`,
      phone: "(555) 555-0" + employeeData.indexOf(emp),
      role: emp.role,
      employmentType: emp.type,
      status: "active",
      hireDate: "2024-01-15",
      payRate: emp.rate,
      payRateType: emp.rateType,
      overtimeEligible: emp.ot,
      gpsTrackingEnabled: emp.gps,
      emergencyContact: { name: "Emergency Contact", phone: "(555) 999-9999", relationship: "Spouse" },
      createdBy: adminId,
    } as any);
  }
  console.log(`✅ ${employeeData.length} employees created`);

  // ─── Projects ───
  const projectData = [
    { name: "Oak Street Office Building", num: "PROJ-2024-001", status: "active", client: "Meridian Properties", addr: "100 Oak Street", city: "Portland", st: "OR", amount: "1250000", start: "2024-03-01", end: "2024-11-30" },
    { name: "Harbor View Residential", num: "PROJ-2024-002", status: "active", client: "Coastal Living Homes", addr: "250 Harbor Blvd", city: "Portland", st: "OR", amount: "850000", start: "2024-05-15", end: "2025-02-28" },
    { name: "Downtown Renovation", num: "PROJ-2024-003", status: "planning", client: "City Center Partners", addr: "500 Main Street", city: "Portland", st: "OR", amount: "450000", start: "2024-09-01", end: "2025-03-15" },
  ];

  const projectIds: string[] = [];
  for (const proj of projectData) {
    const projId = uuidv4();
    projectIds.push(projId);
    await db.insert(projects).values({
      id: projId,
      companyId,
      name: proj.name,
      projectNumber: proj.num,
      status: proj.status,
      clientName: proj.client,
      address: proj.addr,
      city: proj.city,
      state: proj.st,
      contractAmount: proj.amount,
      startDate: proj.start,
      estimatedEndDate: proj.end,
      allowMobileTimeTracking: true,
      requireGpsOnClockIn: true,
    } as any);
  }
  console.log(`✅ ${projectData.length} projects created`);

  // ─── Project Assignments ───
  for (const projId of [projectIds[0], projectIds[1]]) {
    for (const empId of [employeeIds[0], employeeIds[1], employeeIds[2], employeeIds[4], employeeIds[5]]) {
      await db.insert(projectAssignments).values({
        id: uuidv4(),
        projectId: projId,
        employeeId: empId,
        role: "assigned",
      } as any);
    }
  }
  console.log("✅ Project assignments created");

  // ─── Job Cost Codes ───
  const costCodeDefs: Record<string, Array<{ code: string; name: string; type: string; budget: string; hours: string }>> = {
    [projectIds[0]]: [
      { code: "01-100", name: "Site Preparation", type: "labor", budget: "25000", hours: "400" },
      { code: "01-200", name: "Foundation", type: "labor", budget: "45000", hours: "600" },
      { code: "02-100", name: "Structural Framing", type: "material", budget: "180000", hours: "800" },
      { code: "02-200", name: "Roofing", type: "subcontract", budget: "85000", hours: "0" },
      { code: "03-100", name: "Electrical", type: "subcontract", budget: "95000", hours: "0" },
      { code: "03-200", name: "Plumbing", type: "subcontract", budget: "75000", hours: "0" },
    ],
    [projectIds[1]]: [
      { code: "01-100", name: "Demolition", type: "labor", budget: "15000", hours: "200" },
      { code: "01-200", name: "Framing", type: "labor", budget: "35000", hours: "500" },
      { code: "02-100", name: "Finish Carpentry", type: "labor", budget: "42000", hours: "600" },
      { code: "02-200", name: "Flooring", type: "material", budget: "28000", hours: "0" },
      { code: "03-100", name: "HVAC", type: "subcontract", budget: "55000", hours: "0" },
    ],
    [projectIds[2]]: [
      { code: "01-100", name: "Interior Demo", type: "labor", budget: "12000", hours: "160" },
      { code: "01-200", name: "Drywall & Paint", type: "labor", budget: "22000", hours: "300" },
      { code: "02-100", name: "Flooring & Tile", type: "material", budget: "18000", hours: "0" },
      { code: "02-200", name: "Fixtures & Finishes", type: "material", budget: "15000", hours: "0" },
    ],
  };

  const costCodeIds: Record<string, string[]> = {};
  for (const [projId, codes] of Object.entries(costCodeDefs)) {
    costCodeIds[projId] = [];
    for (const cc of codes) {
      const ccId = uuidv4();
      costCodeIds[projId].push(ccId);
      await db.insert(jobCostCodes).values({
        id: ccId,
        companyId,
        projectId: projId,
        code: cc.code,
        name: cc.name,
        costType: cc.type,
        isBillable: true,
        budgetAmount: cc.budget,
        budgetHours: cc.hours,
        sortOrder: String(codes.indexOf(cc)),
      } as any);
    }
  }
  console.log("✅ Job cost codes created");

  // ─── Time Entries ───
  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  let timeEntryCount = 0;

  for (let dayOffset = 14; dayOffset >= 1; dayOffset--) {
    const date = new Date(now.getTime() - dayOffset * dayMs);
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    const fieldEmployees = [employeeIds[0], employeeIds[1], employeeIds[2], employeeIds[4], employeeIds[5]];
    for (const empId of fieldEmployees) {
      const projIdx = Math.floor(Math.random() * 2);
      const projId = projectIds[projIdx];
      const codes = costCodeIds[projId];
      const ccId = codes[Math.floor(Math.random() * codes.length)];

      const clockIn = new Date(date);
      clockIn.setHours(7, 0, 0, 0);
      const clockOut = new Date(date);
      clockOut.setHours(15, 30, 0, 0);

      const diffMs = clockOut.getTime() - clockIn.getTime();
      const totalHours = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;
      const overtimeHours = totalHours > 8 ? Math.round((totalHours - 8) * 100) / 100 : 0;

      await db.insert(timeEntries).values({
        id: uuidv4(),
        companyId,
        employeeId: empId,
        projectId: projId,
        jobCostCodeId: ccId,
        clockIn: clockIn.toISOString(),
        clockOut: clockOut.toISOString(),
        totalHours: String(totalHours),
        overtimeHours: String(overtimeHours),
        clockInLat: "45.5152",
        clockInLng: "-122.6784",
        clockInAccuracy: "8.5",
        clockOutLat: "45.5155",
        clockOutLng: "-122.6788",
        clockOutAccuracy: "6.2",
        gpsBreadcrumbs: [
          { lat: 45.5152, lng: -122.6784, accuracy: 8.5, timestamp: clockIn.toISOString() },
          { lat: 45.5153, lng: -122.6785, accuracy: 7.1, timestamp: new Date(clockIn.getTime() + 300000).toISOString() },
        ],
        status: "approved",
        approvedBy: adminId,
        approvedAt: clockOut.toISOString(),
        note: "Regular work day",
      } as any);
      timeEntryCount++;
    }
  }
  console.log(`✅ ${timeEntryCount} time entries created`);

  // ─── Estimate ───
  const estimateId = uuidv4();
  await db.insert(estimates).values({
    id: estimateId,
    companyId,
    estimateNumber: "EST-2024-001",
    title: "Riverside Community Center",
    type: "bid",
    clientName: "City of Portland Parks Dept",
    clientEmail: "parks@portland.gov",
    clientPhone: "(503) 555-1234",
    projectAddress: "1500 River Road",
    projectCity: "Portland",
    projectState: "OR",
    projectZipCode: "97201",
    subtotal: "520000",
    taxPercent: "0",
    taxAmount: "0",
    totalAmount: "580000",
    markupPercent: "10",
    markupAmount: "58000",
    validUntil: "2025-01-31",
    status: "draft",
    notes: "Preliminary estimate for community center project",
    terms: "Net 30",
    createdBy: adminId,
  } as any);

  const estLineItems = [
    { desc: "Site Work & Grading", type: "subcontract", qty: "1", unit: "ls", unitCost: "85000", totalCost: "85000", totalPrice: "93500" },
    { desc: "Foundation & Slab", type: "subcontract", qty: "1", unit: "ls", unitCost: "120000", totalCost: "120000", totalPrice: "132000" },
    { desc: "Framing Labor", type: "labor", qty: "800", unit: "hr", unitCost: "45", totalCost: "36000", totalPrice: "39600" },
    { desc: "Framing Materials", type: "material", qty: "1", unit: "ls", unitCost: "95000", totalCost: "95000", totalPrice: "104500" },
    { desc: "Roofing", type: "subcontract", qty: "1", unit: "ls", unitCost: "65000", totalCost: "65000", totalPrice: "71500" },
    { desc: "Electrical", type: "subcontract", qty: "1", unit: "ls", unitCost: "55000", totalCost: "55000", totalPrice: "60500" },
    { desc: "Plumbing", type: "subcontract", qty: "1", unit: "ls", unitCost: "45000", totalCost: "45000", totalPrice: "49500" },
    { desc: "Project Management", type: "labor", qty: "200", unit: "hr", unitCost: "55", totalCost: "11000", totalPrice: "12100" },
  ];

  for (const item of estLineItems) {
    await db.insert(estimateLineItems).values({
      id: uuidv4(),
      estimateId,
      lineNumber: String(estLineItems.indexOf(item) + 1),
      description: item.desc,
      costType: item.type,
      quantity: item.qty,
      unitType: item.unit,
      unitCost: item.unitCost,
      totalCost: item.totalCost,
      markupPercent: "10",
      totalPrice: item.totalPrice,
      sortOrder: String(estLineItems.indexOf(item)),
    } as any);
  }
  console.log("✅ 1 estimate with 8 line items created");

  // ─── Invoices ───
  const invoice1Id = uuidv4();
  await db.insert(invoices).values({
    id: invoice1Id,
    companyId,
    projectId: projectIds[0],
    invoiceNumber: "INV-2024-001",
    invoiceType: "standard",
    billToName: "Meridian Properties",
    billToAddress: "2000 Corporate Blvd, Portland, OR 97201",
    billToEmail: "ap@meridianprop.com",
    invoiceDate: "2024-06-15",
    dueDate: "2024-07-15",
    subtotal: "185000",
    taxAmount: "0",
    totalAmount: "185000",
    amountPaid: "0",
    balanceDue: "185000",
    status: "sent",
    sentAt: "2024-06-15T00:00:00Z",
  } as any);

  await db.insert(invoiceLineItems).values({
    id: uuidv4(),
    invoiceId: invoice1Id,
    description: "Site Preparation",
    quantity: "1",
    unitPrice: "25000",
    amount: "25000",
    sortOrder: "0",
  } as any);
  await db.insert(invoiceLineItems).values({
    id: uuidv4(),
    invoiceId: invoice1Id,
    description: "Foundation Work",
    quantity: "1",
    unitPrice: "45000",
    amount: "45000",
    sortOrder: "1",
  } as any);
  await db.insert(invoiceLineItems).values({
    id: uuidv4(),
    invoiceId: invoice1Id,
    description: "Structural Steel",
    quantity: "20000",
    unitPrice: "5.75",
    amount: "115000",
    sortOrder: "2",
  } as any);
  console.log("✅ Standard AR invoice created");

  // AIA G702/G703
  const invoice2Id = uuidv4();
  await db.insert(invoices).values({
    id: invoice2Id,
    companyId,
    projectId: projectIds[1],
    invoiceNumber: "AIA-2024-001",
    invoiceType: "aia",
    billToName: "Coastal Living Homes",
    billToAddress: "800 Shoreline Dr, Portland, OR 97202",
    billToEmail: "accounting@coastalliving.com",
    invoiceDate: "2024-07-01",
    dueDate: "2024-08-01",
    subtotal: "142000",
    taxAmount: "0",
    totalAmount: "142000",
    amountPaid: "0",
    balanceDue: "142000",
    status: "draft",
    aiaApplicationNumber: "1",
    aiaContractSum: "850000",
    aiaPreviousCompleted: "0",
    aiaThisPeriod: "142000",
    aiaTotalCompleted: "142000",
    aiaRetentionPercent: "10",
    aiaRetentionAmount: "14200",
    aiaNetDue: "127800",
  } as any);

  const aiaLineItems = [
    { desc: "Demolition", sched: "15000", prev: "0", period: "15000", toDate: "15000", balance: "0", amount: "15000" },
    { desc: "Framing", sched: "35000", prev: "0", period: "35000", toDate: "35000", balance: "0", amount: "35000" },
    { desc: "Finish Carpentry", sched: "42000", prev: "0", period: "32000", toDate: "32000", balance: "10000", amount: "32000" },
    { desc: "Flooring", sched: "28000", prev: "0", period: "28000", toDate: "28000", balance: "0", amount: "28000" },
    { desc: "HVAC", sched: "55000", prev: "0", period: "24000", toDate: "24000", balance: "31000", amount: "24000" },
    { desc: "Retention (10%)", sched: "85000", prev: "0", period: "0", toDate: "0", balance: "85000", amount: "0" },
  ];

  for (const item of aiaLineItems) {
    await db.insert(invoiceLineItems).values({
      id: uuidv4(),
      invoiceId: invoice2Id,
      description: item.desc,
      aiaScheduledValue: item.sched,
      aiaPreviousWorkCompleted: item.prev,
      aiaWorkCompletedThisPeriod: item.period,
      aiaTotalCompletedToDate: item.toDate,
      aiaBalanceToFinish: item.balance,
      amount: item.amount,
      sortOrder: String(aiaLineItems.indexOf(item)),
    } as any);
  }
  console.log("✅ AIA G702/G703 invoice created");

  // ─── HR Documents ───
  const hrDocData = [
    { emp: employeeIds[0], type: "w4", name: "W-4 2024 Mike Torres", file: "w4-mtorres-2024.pdf", path: "/hr/w4/mtorres-2024.pdf" },
    { emp: employeeIds[0], type: "i9", name: "I-9 Mike Torres", file: "i9-mtorres.pdf", path: "/hr/i9/mtorres.pdf" },
    { emp: employeeIds[1], type: "w4", name: "W-4 2024 Carlos Garcia", file: "w4-cgarcia-2024.pdf", path: "/hr/w4/cgarcia-2024.pdf" },
    { emp: employeeIds[1], type: "certification", name: "OSHA 30-Hour Card", file: "osha-cgarcia.pdf", path: "/hr/cert/osha-cgarcia.pdf" },
    { emp: employeeIds[2], type: "license", name: "Electrical License", file: "elec-license-jwilson.pdf", path: "/hr/license/jwilson.pdf", expiry: "2025-06-01" },
    { emp: employeeIds[4], type: "w4", name: "W-4 2024 Dave Martinez", file: "w4-dmartinez-2024.pdf", path: "/hr/w4/dmartinez-2024.pdf" },
    { emp: employeeIds[4], type: "contract", name: "Employment Contract", file: "contract-dmartinez.pdf", path: "/hr/contract/dmartinez.pdf" },
    { emp: employeeIds[5], type: "contract", name: "Subcontractor Agreement", file: "sub-rkim.pdf", path: "/hr/contract/rkim-sub.pdf" },
  ];

  for (const doc of hrDocData) {
    await db.insert(hrDocuments).values({
      id: uuidv4(),
      companyId,
      employeeId: doc.emp,
      documentType: doc.type,
      documentName: doc.name,
      fileName: doc.file,
      storagePath: doc.path,
      storageProvider: "local",
      isVerified: true,
      verifiedBy: adminId,
      verifiedAt: "2024-01-15T00:00:00Z",
      issueDate: "2024-01-01",
      expiryDate: (doc as any).expiry || null,
      uploadedBy: adminId,
    } as any);
  }
  console.log(`✅ ${hrDocData.length} HR documents created`);

  // ─── Summary ───
  console.log("\n═══════════════════════════════════");
  console.log("✅  Seed complete!");
  console.log("═══════════════════════════════════");
  console.log(`   Company:    BuildRight Construction Co.`);
  console.log(`   Admin:      admin@buildright.com / demo1234`);
  console.log(`   Employees:  ${employeeData.length}`);
  console.log(`   Projects:   ${projectData.length}`);
  console.log(`   Cost Codes: ${Object.values(costCodeDefs).flat().length}`);
  console.log(`   Time Entries: ${timeEntryCount}`);
  console.log(`   Estimates:  1`);
  console.log(`   Invoices:   2 (1 Standard + 1 AIA G702/G703)`);
  console.log(`   HR Docs:    ${hrDocData.length}`);
  console.log("═══════════════════════════════════\n");
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});