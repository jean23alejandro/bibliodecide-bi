# Ejecuta database\validaciones.sql para los casos de validación y guarda la salida.
$u = ((Get-Content .env | Where-Object { $_ -match '^DATABASE_URL=' }) -replace '^DATABASE_URL=','').Trim('"').Trim("'")
$psql = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
$salida = "docs\evidencias\validaciones_sql.txt"
New-Item -ItemType Directory -Force docs\evidencias | Out-Null
"Evidencia SQL independiente (database\validaciones.sql)" | Out-File $salida -Encoding utf8

$casos = @(
  @{ n = "1. base, umbrales originales";        esc = "base";             p = 35; w = 5000;  c = 0 },
  @{ n = "2. base, P_MAX 36";                   esc = "base";             p = 36; w = 5000;  c = 0 },
  @{ n = "3. base, P_MAX 33";                   esc = "base";             p = 33; w = 5000;  c = 0 },
  @{ n = "4. base, P_MAX 33 y W_MIN 10000";     esc = "base";             p = 33; w = 10000; c = 0 },
  @{ n = "5. prueba1_altera, originales";       esc = "prueba1_altera";   p = 35; w = 5000;  c = 0 },
  @{ n = "6. prueba2_conserva, originales";     esc = "prueba2_conserva"; p = 35; w = 5000;  c = 0 },
  @{ n = "7. base, calif_min 5 (sin resultados)"; esc = "base";           p = 35; w = 5000;  c = 5 }
)
foreach ($k in $casos) {
  "`n=== $($k.n) (esc=$($k.esc), p_max=$($k.p), w_min=$($k.w), calif_min=$($k.c)) ===" | Out-File $salida -Append -Encoding utf8
  & $psql $u -v esc=$($k.esc) -v p_max=$($k.p) -v w_min=$($k.w) -v calif_min=$($k.c) -f database\validaciones.sql 2>&1 |
    Out-File $salida -Append -Encoding utf8
}
Write-Host "Listo: $salida"