import { defineConfig } from '@playwright/test';
import proof from './playwright.config';
export default defineConfig({ ...proof, testMatch: '**/publication.check.ts' });
