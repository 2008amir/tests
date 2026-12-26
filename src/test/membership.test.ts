import { describe, expect, it } from 'vitest';
import { expiryWithGrace, MEMBERSHIP_PLANS, passwordsMatch, readUsage, usageRange } from '@/lib/membership';
describe('membership terms',()=>{
 it('offers 150 monthly or 1800 yearly for $5 monthly or $54 yearly',()=>{expect(MEMBERSHIP_PLANS[0]).toMatchObject({monthly:5,annualMonthly:4.5,annualTotal:54,monthlyCredits:150,yearlyCredits:1800});});
 it('offers 400 monthly or 4800 yearly for $10 monthly or $108 yearly',()=>{expect(MEMBERSHIP_PLANS[1]).toMatchObject({monthly:10,annualMonthly:9,annualTotal:108,monthlyCredits:400,yearlyCredits:4800});});
 it('offers unlimited for $25 monthly or $276 yearly',()=>{expect(MEMBERSHIP_PLANS[2]).toMatchObject({monthly:25,annualMonthly:23,annualTotal:276,monthlyCredits:null,yearlyCredits:null});});
 it('expires monthly credits five days after the term',()=>{expect(expiryWithGrace(new Date('2026-12-31T12:00:00Z'),'month').toISOString()).toBe('2027-01-05T12:00:00.000Z');});
 it('expires yearly credits one calendar month after the term',()=>{expect(expiryWithGrace(new Date('2026-01-31T12:00:00Z'),'year').toISOString()).toBe('2026-02-28T12:00:00.000Z');});
 it('rejects unequal confirmation passwords without changing length requirements',()=>{expect(passwordsMatch('abcdef','abcdeg')).toBe(false);expect(passwordsMatch('abcdef','abcdef')).toBe(true);});
 it('never makes up missing server counts',()=>{expect(()=>readUsage({remaining:15})).toThrow('unavailable');});
 it('accepts the server’s counts',()=>{expect(readUsage({remaining:25,daily:15,subscription:0,referral:10,today:0,total:0,testRemaining:2,unlimited:false})).toMatchObject({remaining:25,referral:10,testRemaining:2});});
 it('uses consecutive non-overlapping UTC history windows',()=>{expect(usageRange(0,new Date('2026-12-26T22:00:00Z'))).toEqual({start:'2026-11-27',end:'2026-12-26'});expect(usageRange(1,new Date('2026-12-26T22:00:00Z'))).toEqual({start:'2026-10-28',end:'2026-11-26'});});
});
