


const users = [
  {
    person: {
      name: "",
      email: "dominika.kopcikova@postbellum.cz",
      phone: "1234567890"
    },
    employee: {
      mustChangePassword: false,
      password: "1234",
      role: ["ADMIN"],
    }
  },

  {
    person: {

    },
    employee: {
      
    }
  },

  {
    person: {

    },
    employee: {
      
    }
  },

  {
    person: {

    },
    employee: {
      
    }
  },

  {
    person: {

    },
    employee: {
      
    }
  }
]




/**
 * Seed script for the CRM database.
 *
 * Prisma ORM 8 has no `prisma db seed`; run this file through a package.json script.
 * Place it at src/prisma/seed.ts (next to db.ts) and add:
 *   "db:seed": "tsx src/prisma/seed.ts"
 * Then:
 *   npm run db:seed                       -> admins + sample data
 *   npm run db:seed -- --admins-only      -> only the admin employees (safe for production)
 *
 * Run `npm run db:init` (or your db update command) first so the tables exist,
 * and make sure DATABASE_URL is set in the shell you run this from.
 *
 * The script is idempotent: it looks rows up by a natural key (email / name)
 * before creating them, so running it twice will not create duplicates.
 *
 * NOTE: the import below is relative because the "@/" alias usually does not
 * resolve outside Next.js. Text date columns (DateString, TimestamptzString)
 * take ISO 8601 strings, which is what this file passes.
 */
import { db } from "@/prisma/db";

const orm = db.orm.public;

// Prisma 8 types enum columns as exact string literals, so plain `string` is rejected.
// These mirror the enums in the contract; keep them in sync with your .prisma file.
type RoleType = "ADMIN" | "MAIN_COORDINATOR" | "LOCAL_COORDINATOR";
type BranchName = (typeof BRANCHES)[number]["name"];

// ---------------------------------------------------------------------------
// 1. ADMIN EMPLOYEES  <-- paste your list here
// ---------------------------------------------------------------------------
// Every entry becomes a Person + Employee with role ["ADMIN"],
// password "1234" and mustChangePassword = false.
type AdminSeed = { name: string; email: string; phone?: string };

const ADMINS: AdminSeed[] = [
  // TODO: add the admin employees, e.g.
  // { name: "Jane Doe", email: "jane.doe@example.com", phone: "+420700000100" },
  {name: "Dominika Kopčiková", email:"dominika.kopcikova@postbellum.cz", phone:"0987654321"},
  {name: "Karolína Mooz", email: "karolina.mooz@postbellum.cz", phone: "1234567890"},
  {name: "Veronika Heřmánková", email: "veronika.hermankova@postbellum.cz", phone: "1234567890"},
  {name: "Markéta Koropecká", email: "marketa.koropecka@postbellum.cz", phone: "1234567890"},
  {name: "Eva Mikulášková", email: "eva.mikulaskova@postbellum.cz", phone: "1234567890"},
  {name: "Markéta Kultová", email: "marketa.kultova@postbellum.cz", phone: "1234567890"},
  {name: "Michelle Femc-Bagwell", email: "mfb@pb.edu", phone: "1234567890"},
  {name: "Mallory Bagwell", email: "mb@pb.edu", phone: "1234567890"},
  {name: "Charlotte Lutolf", email: "lclutolf@wpi.edu", phone: "1234567890"},
  {name: "Kevin Lai", email: "klai@wpi.edu", phone: "1234567890"},
  {name: "Michael Tucker", email: "mptucker@wpi.edu", phone: "1234567890"},
  {name: "Mira Kabbara", email: "mkabbara@wpi.edu", phone: "1234567890"}
];

const ADMIN_PASSWORD = "1234";

// If your login code hashes passwords, swap this for the same hash function.
// The existing rows in the Employee table hold plain text, so this matches them.
const passwordFor = (plain: string) => plain;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const iso = (d: string) => new Date(d).toISOString();

async function findOrCreatePerson(data: {
  name: string;
  email: string;
  phone?: string;
  orgId?: number;
  branchName?: BranchName;
}) {
  const existing = await orm.Person.where({ email: data.email }).first();
  if (existing) return existing;
  return orm.Person.create({...data, updatedAt: new Date().toISOString()});
}

async function createEmployee(
  person: { id: number },
  opts: { role: RoleType[]; mustChangePassword: boolean; password?: string }
) {
  const existing = await orm.Employee.where({ personId: person.id }).first();
  if (existing) return existing;
  return orm.Employee.create({
    personId: person.id,
    password: passwordFor(opts.password ?? ADMIN_PASSWORD),
    pfpImgUrl: "",
    mustChangePassword: opts.mustChangePassword,
    role: opts.role,
  });
}

// ---------------------------------------------------------------------------
// Static reference data
// ---------------------------------------------------------------------------
const BRANCHES = [
  { name: "PRAHA", region: "PRAHA", institute: "Prague Institute" },
  { name: "SEVERNÍ_ČECHY", region: "ÚSTECKÝ", institute: "North Bohemia Institute" },
  { name: "VÝCHODNÍ_ČECHY", region: "KRÁLOVÉHRADECKÝ", institute: "East Bohemia Institute" },
  { name: "STŘEDNÍ_MORAVA", region: "OLOMOUCKÝ", institute: "Central Moravia Institute" },
  { name: "PLZEŇSKÝ_KRAJ", region: "PLZEŇSKÝ", institute: "Plzeň Institute" },
  { name: "JIŽNÍ_MORAVA", region: "JIHOMORAVSKÝ", institute: "South Moravia Institute" },
  { name: "JIŽNÍ_ČECHY", region: "JIHOČESKÝ", institute: "South Bohemia Institute" },
  { name: "KARLOVARSKÝ_KRAJ", region: "KARLOVARSKÝ", institute: "Karlovy Vary Institute" },
  { name: "MORAVSKOSLEZSKÝ_KRAJ", region: "MORAVSKOSLEZSKÝ", institute: "Moravia-Silesia Institute" },
] as const;

// One school per city, mirroring the existing data (teacher.N@example.com -> city N).
const CITIES = [
  { city: "Praha", region: "PRAHA", branch: "PRAHA" },
  { city: "Kladno", region: "STŘEDOČESKÝ", branch: "PRAHA" },
  { city: "České Budějovice", region: "JIHOČESKÝ", branch: "JIŽNÍ_ČECHY" },
  { city: "Plzeň", region: "PLZEŇSKÝ", branch: "PLZEŇSKÝ_KRAJ" },
  { city: "Karlovy Vary", region: "KARLOVARSKÝ", branch: "KARLOVARSKÝ_KRAJ" },
  { city: "Ústí nad Labem", region: "ÚSTECKÝ", branch: "SEVERNÍ_ČECHY" },
  { city: "Liberec", region: "LIBERECKÝ", branch: "SEVERNÍ_ČECHY" },
  { city: "Hradec Králové", region: "KRÁLOVÉHRADECKÝ", branch: "VÝCHODNÍ_ČECHY" },
  { city: "Pardubice", region: "PARDUBICKÝ", branch: "VÝCHODNÍ_ČECHY" },
  { city: "Brno", region: "JIHOMORAVSKÝ", branch: "JIŽNÍ_MORAVA" },
  { city: "Olomouc", region: "OLOMOUCKÝ", branch: "STŘEDNÍ_MORAVA" },
  { city: "Zlín", region: "ZLÍNSKÝ", branch: "STŘEDNÍ_MORAVA" },
  { city: "Ostrava", region: "MORAVSKOSLEZSKÝ", branch: "MORAVSKOSLEZSKÝ_KRAJ" },
  { city: "Jihlava", region: "JIHLAVA", branch: "JIŽNÍ_MORAVA" },
] as const;

const PROGRAMS = [
  { type: "STORIES_OF_OUR_NEIGHBORS", name: "Stories of Our Neighbors", description: "Students research and tell the stories of people in their community." },
  { type: "MEMORY_OF_NATIONS_THEATRE", name: "Memory of Nations Theatre", description: "Theatre performances built from witness testimonies." },
  { type: "STORY_ON", name: "Story On", description: "Storytelling and media projects for secondary schools." },
  { type: "SCHOOL_NETWORK", name: "School Network", description: "Seminars connecting teachers across schools." },
  { type: "EDUCATION_DEVELOPMENT", name: "Education Development", description: "Teaching materials and teacher training." },
  { type: "WORKSHOPS", name: "Workshops", description: "One-off workshops delivered at schools." },
] as const;

// ---------------------------------------------------------------------------
// Seed steps
// ---------------------------------------------------------------------------
async function seedAdmins() {
  const ids: number[] = [];
  for (const a of ADMINS) {
    const person = await findOrCreatePerson(a);
    await createEmployee(person, {
      role: ["ADMIN"],
      mustChangePassword: false,
      password: ADMIN_PASSWORD,
    });
    ids.push(person.id);
    console.log(`admin ready: ${a.name} <${a.email}>`);
  }
  if (ADMINS.length === 0) {
    console.warn("ADMINS is empty: no admin employees were created.");
  }
  return ids;
}

async function seedSampleData(adminIds: number[]) {
  // --- Branches ---------------------------------------------------------
  for (const b of BRANCHES) {
    const existing = await orm.Branch.where({ name: b.name }).first();
    if (!existing) await orm.Branch.create(b);
  }

  // --- Organizations + teachers ----------------------------------------
  const orgIds: number[] = [];
  for (let i = 0; i < CITIES.length; i++) {
    const c = CITIES[i];
    const name = `${i % 2 === 0 ? "Primary" : "Secondary"} School ${c.city}`;
    let org = await orm.Organization.where({ name }).first();
    if (!org) {
      org = await orm.Organization.create({
        name,
        phone: `+4207000000${String(i + 1).padStart(2, "0")}`,
        email: `school.${i + 1}@example.com`,
        type: i % 2 === 0 ? "PRIMARY_SCHOOL" : "SECONDARY_SCHOOL",
        region: c.region,
        relationship: (["POOR", "AVERAGE", "EXCELLENT"] as const)[i % 3],
        address: { street: "Hlavní 1", city: c.city, country: "Czechia", zipCode: "110 00" },
        branchName: c.branch,
        updatedAt: new Date().toISOString(),
      });
    }
    orgIds.push(org.id);

    const teacher = await findOrCreatePerson({
      name: `Teacher ${c.city}`,
      email: `teacher.${i + 1}@example.com`,
      phone: `+4207000000${String(i + 1).padStart(2, "0")}`,
      orgId: org.id,
      branchName: c.branch,
    });
    const hasRole = await orm.PersonRoles.where({ personId: teacher.id }).first();
    if (!hasRole) await orm.PersonRoles.create({ personId: teacher.id, type: "TEACHER" });

    const hasJob = await orm.PersonEmployment.where({ personId: teacher.id }).first();
    if (!hasJob) {
      await orm.PersonEmployment.create({
        personId: teacher.id,
        orgId: org.id,
        startDate: "2020-09-01",
      });
    }
  }

  // --- Coordinators (employees, must change password on first login) ----
  const coordinators: { name: string; email: string; role: RoleType[]; branch: BranchName }[] = [
    { name: "Main Coordinator", email: "main.coordinator@example.com", role: ["MAIN_COORDINATOR"], branch: "PRAHA" },
    { name: "Local Coordinator Brno", email: "local.coordinator@example.com", role: ["LOCAL_COORDINATOR"], branch: "JIŽNÍ_MORAVA" },
  ];
  const coordinatorIds: number[] = [];
  for (const c of coordinators) {
    const person = await findOrCreatePerson({ name: c.name, email: c.email, branchName: c.branch });
    await createEmployee(person, { role: c.role, mustChangePassword: true, password: "1234" });
    const hasAssignment = await orm.EmployeeAssignment.where({ employeeId: person.id }).first();
    if (!hasAssignment) {
      await orm.EmployeeAssignment.create({
        employeeId: person.id,
        role: c.role[0],
        branch: c.branch,
        branchName: c.branch,
      });
    }
    coordinatorIds.push(person.id);
  }
  const staffIds = [...adminIds, ...coordinatorIds];

  // --- Programs ---------------------------------------------------------
  const programIds: Record<string, number> = {};
  for (const p of PROGRAMS) {
    let program = await orm.Program.where({ name: p.name }).first();
    if (!program) program = await orm.Program.create({ name: p.name, description: p.description, updatedAt: new Date().toISOString(), });
    programIds[p.type] = program.id;
  }

  // --- Municipalities (sponsors) ---------------------------------------
  const municipalities = [
    { name: "Praha", mayor: "Mayor of Praha" },
    { name: "Brno", mayor: "Mayor of Brno" },
  ];
  for (const m of municipalities) {
    let muni = await orm.Municipality.where({ name: m.name }).first();
    if (!muni) muni = await orm.Municipality.create(m);
    const programId = programIds["STORIES_OF_OUR_NEIGHBORS"];
    const link = await orm.MunicipalityPrograms
      .where({ municipalityId: muni.id })
      .first();
    if (!link) await orm.MunicipalityPrograms.create({ municipalityId: muni.id, programId });
  }

  // --- Participations ---------------------------------------------------
  const statuses = ["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"] as const;
  for (let i = 0; i < PROGRAMS.length; i++) {
    const p = PROGRAMS[i];
    const orgId = orgIds[i];
    const name = `${p.name} @ ${CITIES[i].city}`;
    let participation = await orm.Participation.where({ name }).first();
    if (!participation) {
      participation = await orm.Participation.create({
        name,
        startDate: iso(`2026-0${(i % 9) + 1}-10T09:00:00Z`),
        endDate: iso(`2026-0${(i % 9) + 1}-24T15:00:00Z`),
        status: statuses[i % statuses.length],
        notes: `Sample participation for ${p.name}.`,
        organizationId: orgId,
        programId: programIds[p.type],
        programType: p.type,
      });

      if (staffIds.length > 0) {
        await orm.ParticipationEmployees.create({
          participationId: participation.id,
          employeeId: staffIds[i % staffIds.length],
        });
      }

      const teacher = await orm.Person.where({ email: `teacher.${i + 1}@example.com` }).first();
      if (teacher) {
        await orm.ParticipationContacts.create({
          participationId: participation.id,
          personId: teacher.id,
        });
      }
    }
  }

  // --- Interactions -----------------------------------------------------
  const modes = ["PHONE", "EMAIL", "IN_PERSON", "VIDEO_CALL", "MESSAGE"] as const;
  const alreadyHasInteractions = await orm.Interaction.where({ organizationId: orgIds[0] }).first();
  if (!alreadyHasInteractions) {
    for (let i = 0; i < 8; i++) {
      const teacher = await orm.Person.where({ email: `teacher.${i + 1}@example.com` }).first();
      // Optional fields are only included when they have a value.
      await orm.Interaction.create({
        ...(staffIds.length > 0 ? { employeeId: staffIds[i % staffIds.length] } : {}),
        ...(teacher ? { personId: teacher.id } : {}),
        organizationId: orgIds[i],
        programId: programIds[PROGRAMS[i % PROGRAMS.length].type],
        contactedAt: iso(`2026-11-${String(i + 1).padStart(2, "0")}T10:00:00Z`),
        mode: modes[i % modes.length],
      });
    }
  }
}

// ---------------------------------------------------------------------------
async function main() {
  const adminsOnly = process.argv.includes("--admins-only");

  const adminIds = await seedAdmins();
  if (!adminsOnly) {
    await seedSampleData(adminIds);
  }
  console.log("seed finished");
}

main().catch((e) => {
  console.error("seed failed:", e);
  process.exit(1);
});