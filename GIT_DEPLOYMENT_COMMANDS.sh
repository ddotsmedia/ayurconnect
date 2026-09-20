#!/bin/bash

# ============================================================================
# EASY JOB POSTING - GIT DEPLOYMENT COMMANDS
# ============================================================================
# Run these commands in your ayurconnect repository to deploy the feature

# ============================================================================
# STEP 1: NAVIGATE TO YOUR REPOSITORY
# ============================================================================

cd /path/to/your/ayurconnect
# Example: cd ~/projects/ayurconnect
# Example: cd /opt/ayurconnect


# ============================================================================
# STEP 2: VERIFY YOU'RE ON MAIN BRANCH
# ============================================================================

git status
# Should show: On branch main


# ============================================================================
# STEP 3: COPY COMPONENT FILES
# ============================================================================

# Copy the 4 new components to the components directory
cp /path/to/JobPostingModeSelector.tsx apps/web/src/components/
cp /path/to/QuickJobPostForm.tsx apps/web/src/components/
cp /path/to/SmartJobPostForm.tsx apps/web/src/components/
cp /path/to/TemplateJobPostForm.tsx apps/web/src/components/

# Copy the updated page file
cp /path/to/job-create-updated-page.tsx apps/web/src/app/jobs/create/page.tsx


# ============================================================================
# STEP 4: VERIFY FILES WERE COPIED
# ============================================================================

ls -lh apps/web/src/components/Job*.tsx
# Should show 4 files:
# - JobPostingModeSelector.tsx
# - QuickJobPostForm.tsx
# - SmartJobPostForm.tsx
# - TemplateJobPostForm.tsx

ls -lh apps/web/src/app/jobs/create/page.tsx
# Should show the updated page


# ============================================================================
# STEP 5: STAGE FILES FOR COMMIT
# ============================================================================

git add apps/web/src/components/JobPostingModeSelector.tsx
git add apps/web/src/components/QuickJobPostForm.tsx
git add apps/web/src/components/SmartJobPostForm.tsx
git add apps/web/src/components/TemplateJobPostForm.tsx
git add apps/web/src/app/jobs/create/page.tsx

# Verify what will be committed
git status
# Should show 5 files in "Changes to be committed"


# ============================================================================
# STEP 6: CREATE GIT COMMIT
# ============================================================================

git commit -m "feat: Add easy job posting with 3 modes (quick, smart, template)

- Quick Post: 30-second minimal posting (title, location, type)
- Smart Form: Complete form with intelligent defaults
- Template-Based: 6 professional job templates for instant posting
- Mode selector lets users choose their preferred posting method
- All options use existing API endpoints (/api/jobs, /api/jobs/simple-create)
- Mobile responsive with Kerala theme colors and Lucide icons
- Full validation and error handling on client and server
- Backward compatible - no database or API changes needed

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"

# Verify commit was created
git log --oneline | head -3
# Should show your new commit at the top


# ============================================================================
# STEP 7: PUSH TO GITHUB
# ============================================================================

# If using HTTPS (may require GitHub token):
git push origin main

# If using SSH (recommended):
# git push origin main

# Watch the output for success
# Should see: [main xxx] ... pushed to origin


# ============================================================================
# STEP 8: MONITOR GITHUB ACTIONS
# ============================================================================

# Go to: https://github.com/ddotsmedia/ayurconnect/actions
#
# Wait for workflow to complete:
# 1. ✅ Lint & Type Check
# 2. ✅ Build Frontend
# 3. ✅ Run Smoke Tests
# 4. ✅ Deploy to VPS
# 5. ✅ Restart Services
#
# Expected time: 15-20 minutes


# ============================================================================
# STEP 9: VERIFY ON LIVE VPS
# ============================================================================

# SSH to VPS
ssh deploy@194.164.151.202

# Verify files deployed
ls -la /opt/ayurconnect/apps/web/src/components/Job*.tsx
# Should show 4 files

# Check services
pm2 status | grep ayurconnect

# Test the page
curl -s https://ayurconnect.com/job/create | grep "JobPostingModeSelector"
# Or just visit in browser: https://ayurconnect.com/job/create


# ============================================================================
# STEP 10: TEST IN BROWSER
# ============================================================================

# Visit: https://ayurconnect.com/job/create
#
# Verify:
# ✅ See 3 cards (Quick Post, Smart Form, Templates)
# ✅ Cards are clickable
# ✅ Quick form appears when clicked
# ✅ Smart form appears with sections
# ✅ Template selector shows 6 templates
# ✅ Back button returns to selector
# ✅ Can submit and create jobs
# ✅ Jobs appear in dashboard
# ✅ Mobile view is responsive


# ============================================================================
# TROUBLESHOOTING
# ============================================================================

# If GitHub Actions fails:
echo "1. Check Actions logs: https://github.com/ddotsmedia/ayurconnect/actions"
echo "2. Common issues:"
echo "   - TypeScript errors: Check file names match exactly"
echo "   - Import errors: Verify lucide-react is installed"
echo "   - Build errors: Check for syntax errors"
echo ""
echo "3. To fix and retry:"
echo "   - Fix the error"
echo "   - git add ."
echo "   - git commit --amend --no-edit"
echo "   - git push origin main -f"

# If deployment failed on VPS:
echo ""
echo "SSH to VPS and check:"
echo "  pm2 logs ayurconnect-web  # Check app logs"
echo "  pm2 logs ayurconnect-api   # Check API logs"
echo "  pm2 status                 # Check service status"

# Need to rollback?
echo ""
echo "Rollback commands:"
echo "  git revert HEAD"
echo "  git push origin main"
echo "  # GitHub Actions will auto-deploy the rollback"


# ============================================================================
# SUCCESS CHECKLIST
# ============================================================================

echo ""
echo "✅ Deployment Success Checklist:"
echo "  ☐ Commit pushed to GitHub"
echo "  ☐ GitHub Actions workflow completed successfully"
echo "  ☐ VPS deployment finished"
echo "  ☐ PM2 services restarted"
echo "  ☐ Can access https://ayurconnect.com/job/create"
echo "  ☐ See 3 mode cards (Quick, Smart, Template)"
echo "  ☐ Can post jobs using all 3 modes"
echo "  ☐ Jobs appear in dashboard"
echo "  ☐ No errors in browser console"
echo ""
echo "🎉 Feature is live and working!"
