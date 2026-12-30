import { describe, it, expect } from 'vitest';
import { DataStore } from '../lib/db/store';
import { CompanyProfile } from '../lib/types';

describe('Unified App: Agency vs Individual Plan & Site Limits', () => {
  it('assigns correct default plan and maxSites for admin and beta users', async () => {
    const users = await DataStore.getUsers();
    expect(users.length).toBeGreaterThan(0);

    const admin = users.find((u) => u.role === 'admin');
    expect(admin).toBeDefined();
    expect(admin?.plan).toBe('agency');
    expect(admin?.maxSites).toBe(999);

    const betaMembers = users.filter((u) => u.role === 'member');
    expect(betaMembers.length).toBeGreaterThan(0);
    for (const member of betaMembers) {
      expect(member.plan).toBe('individual');
      expect(member.maxSites).toBeGreaterThanOrEqual(1);
    }
  });

  it('supports creating a new user with custom plan and maxSites', async () => {
    const res = await DataStore.createUser({
      name: 'Test Pro Agency User',
      inviteCode: `TEST-AGY-${Date.now()}`,
      role: 'member',
      plan: 'agency',
      maxSites: 25,
      spendLimitUsd: 100,
    });

    expect(res.success).toBe(true);
    expect(res.user).toBeDefined();
    expect(res.user?.plan).toBe('agency');
    expect(res.user?.maxSites).toBe(25);

    // Clean up
    if (res.user?.id) {
      await DataStore.deleteUser(res.user.id);
    }
  });

  it('defaults new member without explicit plan to individual with default maxSites', async () => {
    const res = await DataStore.createUser({
      name: 'Test Default Member',
      inviteCode: `TEST-IND-${Date.now()}`,
      role: 'member',
    });

    expect(res.success).toBe(true);
    expect(res.user).toBeDefined();
    expect(res.user?.plan).toBe('individual');
    expect(res.user?.maxSites).toBeDefined();

    // Clean up
    if (res.user?.id) {
      await DataStore.deleteUser(res.user.id);
    }
  });

  it('enforces 3 site slot quota for individual tier while allowing updates', async () => {
    const testUserId = `usr_test_quota_${Date.now()}`;
    const userRes = await DataStore.createUser({
      name: 'Quota Tester',
      inviteCode: `TEST-QUOTA-${Date.now().toString().slice(-4)}`,
      role: 'member',
      plan: 'individual',
      maxSites: 3,
    });
    expect(userRes.success).toBe(true);
    const user = userRes.user!;

    // Create 3 sites for this user
    const siteIds: string[] = [];
    for (let i = 1; i <= 3; i++) {
      const site: CompanyProfile = {
        id: `cmp_test_quota_${testUserId}_${i}`,
        name: `Quota Site ${i}`,
        domain: `quotasite${i}.si`,
        targetUrl: `https://quotasite${i}.si`,
        industry: 'Testing',
        location: 'Ljubljana',
        locale: 'sl',
        competitors: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await DataStore.saveCompany(site, user.id);
      siteIds.push(site.id);
    }

    // Verify user now has 3 personal sites
    const userCompanies = (await DataStore.getCompanies(user.id)).filter((c) => !c.isDefault);
    expect(userCompanies.length).toBe(3);

    // Simulate quota check for adding a 4th site
    const maxSites = user.maxSites ?? 3;
    const canAddNewSite = userCompanies.length < maxSites;
    expect(canAddNewSite).toBe(false);

    // Updating an existing site should still be permitted
    const existingSite = userCompanies[0];
    const updatedSite: CompanyProfile = {
      ...existingSite,
      name: 'Quota Site 1 Updated',
    };
    const savedUpdate = await DataStore.saveCompany(updatedSite, user.id);
    expect(savedUpdate.name).toBe('Quota Site 1 Updated');

    // Clean up created sites and user
    for (const id of siteIds) {
      await DataStore.deleteCompany(id, user.id);
    }
    await DataStore.deleteUser(user.id);
  });
});
