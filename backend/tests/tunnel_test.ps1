# Test 1: URL extraction from cloudflared log
$log = '2026-08-10T05:27:32Z INF |  https://test-abc-123.trycloudflare.com                          |'
$m = [regex]::Match($log, 'https://[a-z0-9-]+\.trycloudflare\.com')
if ($m.Success) { Write-Output "EXTRACT_OK: $($m.Value)" } else { Write-Output "EXTRACT_FAIL" }

# Test 2: deploy.yml URL replacement
$deploy = 'C:/Users/admin/Desktop/rare3/.github/workflows/deploy.yml'
$orig = Get-Content -Raw $deploy
$updated = [regex]::Replace($orig, '(?m)(VITE_API_URL:\s*)https://[^\r\n]*', '$1https://test-abc-123.trycloudflare.com/api/v1')
if ($updated -match 'VITE_API_URL: https://test-abc-123.trycloudflare.com/api/v1') {
    Write-Output "REPLACE_OK"
    # verify the placeholder is gone
    if ($updated -match 'your-tunnel-url') { Write-Output "PLACEHOLDER_STILL_PRESENT" } else { Write-Output "PLACEHOLDER_GONE" }
} else {
    Write-Output "REPLACE_FAIL"
    Write-Output ($updated | Select-String 'VITE_API_URL')
}
