import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { compare } from "bcryptjs";

export const AUTHORIZED_ADMIN_EMAILS = [
  "aasishverma2807@gmail.com",
  "sahilmustakhussain260@gmail.com",
  "admin@fastitmusic.in",
  "co-founder@fastitmusic.in",
];

export function normalizeLoginIdentifier(raw: string | null | undefined): string {
  return (raw ?? "").trim().replace(/^@+/, "");
}

export async function generateUniqueUsername(
  dbClient: { user: { findFirst: typeof prisma.user.findFirst } },
  rawName: string
): Promise<string> {
  const baseName =
    rawName.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "artist";
  let candidate = `${baseName}@fastitmusic.in`;
  let suffix = 1;

  while (
    await dbClient.user.findFirst({
      where: { username: { equals: candidate, mode: "insensitive" } },
      select: { id: true },
    })
  ) {
    candidate = `${baseName}${suffix++}@fastitmusic.in`;
  }

  return candidate;
}

export async function findUserByIdentifier(rawIdentifier: string | null | undefined) {
  const cleanIdentifier = normalizeLoginIdentifier(rawIdentifier);
  if (!cleanIdentifier || !prisma) {
    return null;
  }

  const orConditions: Array<
    | { email: { equals: string; mode: "insensitive" } }
    | { username: { equals: string; mode: "insensitive" } }
  > = [
    { email: { equals: cleanIdentifier, mode: "insensitive" } },
    { username: { equals: cleanIdentifier, mode: "insensitive" } },
  ];

  // Also support login/reset with short handle before @fastitmusic.in (e.g. "lunakim")
  if (!cleanIdentifier.includes("@")) {
    orConditions.push({
      username: { equals: `${cleanIdentifier}@fastitmusic.in`, mode: "insensitive" },
    });
  }

  return prisma.user.findFirst({
    where: { OR: orConditions },
  });
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Sign in",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "hello@example.com" },
        password: { label: "Password", type: "password" },
        isAdminLogin: { label: "Admin Login", type: "text" },
        isEmployeeLogin: { label: "Employee Login", type: "text" },
      },
      async authorize(credentials) {
        const cleanIdentifier = normalizeLoginIdentifier(credentials?.email);
        const password = credentials?.password;

        console.log(`[AUTH] Attempting login for: ${cleanIdentifier || "(empty)"}`);
        console.log(`[AUTH] Credentials received:`, { 
          email: cleanIdentifier, 
          isAdmin: credentials?.isAdminLogin,
          isEmployee: credentials?.isEmployeeLogin 
        });

        if (!cleanIdentifier || !password) {
          return null;
        }

        if (!prisma) {
          console.error("[AUTH] Prisma client is not initialized (missing DATABASE_URL).");
          throw new Error("Unable to sign in right now. Please try again later.");
        }

        let user;
        try {
          user = await findUserByIdentifier(cleanIdentifier);
        } catch (dbError) {
          console.error("[AUTH] Database lookup error:", dbError);
          throw new Error("Unable to sign in right now. Please try again later.");
        }

        if (!user) {
          console.log(`[AUTH] User not found: ${cleanIdentifier}`);
          return null;
        }

        if (!user.isActive) {
          console.log(`[AUTH] User inactive: ${cleanIdentifier}`);
          throw new Error("Your account is inactive. Please contact Fastit Music Support.");
        }

        const isAdminPortal    = credentials?.isAdminLogin    === "true";
        const isStaffPortal    = credentials?.isEmployeeLogin === "true";

        // ADMIN: must use /sysadmin/login
        if (user.role === "ADMIN" && !isAdminPortal) {
          console.log(`[AUTH] Admin blocked from public portal: ${cleanIdentifier}`);
          throw new Error("Admin login is not allowed from this portal.");
        }
        if (isAdminPortal) {
          if (user.role !== "ADMIN") {
            console.log(`[AUTH] Non-admin blocked from admin portal: ${cleanIdentifier}`);
            throw new Error("Only administrators can access this portal.");
          }

          // Zero-Trust Founder & Co-Founder Whitelist
          const normalizedEmail = (user.email || "").toLowerCase().trim();
          if (!AUTHORIZED_ADMIN_EMAILS.includes(normalizedEmail)) {
            console.warn(`[SECURITY ALERT] Unauthorized admin login attempt blocked for: ${normalizedEmail}`);
            throw new Error("Access denied. This email is not authorized for executive administrator access.");
          }
        }

        // EMPLOYEE: must use /staff/login
        if (user.role === "EMPLOYEE" && !isStaffPortal) {
          console.log(`[AUTH] Employee blocked from public portal: ${cleanIdentifier}`);
          throw new Error("Staff login is not allowed from this portal.");
        }
        if (user.role !== "EMPLOYEE" && isStaffPortal) {
          console.log(`[AUTH] Non-employee blocked from staff portal: ${cleanIdentifier}`);
          throw new Error("Only employees can access this portal.");
        }

        // Password verification
        if (!user.passwordHash) {
          console.log(`[AUTH] User missing password hash: ${cleanIdentifier}`);
          return null;
        }
        const isPasswordValid = await compare(password, user.passwordHash);

        if (!isPasswordValid) {
          console.log(`[AUTH] Invalid password for: ${cleanIdentifier}`);
          return null;
        }

        console.log(`[AUTH] Successful login: ${cleanIdentifier} (${user.role})`);

        return {
          id: user.id,
          email: user.email,
          name: user.username || user.email.split("@")[0],
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    session: ({ session, token }) => {
      if (session.user && token) {
        (session.user as any).id   = token.id;
        (session.user as any).role = token.role;
      }
      return session;
    },
    jwt: ({ token, user }) => {
      if (user) {
        const u = user as any;
        token.id   = u.id;
        token.role = u.role;
      }
      return token;
    },
  },
};
