const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const users = [
    { email: 'admin@certivert.com', password: 'admin123', role: 'admin', full_name: 'Admin User' },
    { email: 'test@example.com', password: 'password123', role: 'user', full_name: 'Test User' },
    { email: 'issuer@certivert.com', password: 'issuer123', role: 'issuer', full_name: 'Certificate Issuer' },
    { email: 'verifier1@certivert.com', password: 'verifier123', role: 'verifier', full_name: 'Verifier One' },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: user,
    });
    console.log(`Added user: ${user.email}`);
  }
  
  console.log('Seeding complete!');
}

main()
  .catch(e => console.error(e))
  .finally(async () => await prisma.$disconnect());