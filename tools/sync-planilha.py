#!/usr/bin/env python3
"""Sincroniza o REALIZADO da planilha oficial do cliente com o site Gestão de Negócios.

A planilha é a fonte: o script só lê o arquivo (nunca grava nele) e envia os valores da aba de
realizado (linha × mês) para a função "sync-planilha" no Supabase, que atualiza o histórico do ano.

Uso:
  python3 tools/sync-planilha.py --gerar-chave
      Cria a chave de sincronização em ~/.config/gestaodenegocios/sync.env (permissão 600) e a copia
      para a área de transferência. A chave não aparece na tela: cole-a no Supabase como SYNC_TOKEN.
  python3 tools/sync-planilha.py --empresa raduno --planilha "<arquivo.xlsx>" --ano 2026 [--simular]

Só usa a biblioteca padrão do Python 3 (sem instalar nada).
"""
import argparse, json, os, re, secrets, stat, subprocess, sys, urllib.request, urllib.error, zipfile
from datetime import datetime, timezone
from xml.etree import ElementTree as ET

CONF = os.path.expanduser("~/.config/gestaodenegocios/sync.env")
SITE = "https://gestaodenegocios.pages.dev"
UA = {"User-Agent": "GestaoDeNegocios-sync/1.0"}
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
RELNS = "{http://schemas.openxmlformats.org/package/2006/relationships}"


def ler_conf():
    conf = {}
    if os.path.exists(CONF):
        for linha in open(CONF, encoding="utf-8"):
            if "=" in linha and not linha.lstrip().startswith("#"):
                k, v = linha.strip().split("=", 1)
                conf[k.strip()] = v.strip()
    return conf


def gerar_chave():
    os.makedirs(os.path.dirname(CONF), exist_ok=True)
    conf = ler_conf()
    conf["SYNC_TOKEN"] = secrets.token_urlsafe(48)
    with open(CONF, "w", encoding="utf-8") as f:
        f.write("# Chave de sincronização planilha -> site (não compartilhar)\n")
        for k, v in conf.items():
            f.write(f"{k}={v}\n")
    os.chmod(CONF, stat.S_IRUSR | stat.S_IWUSR)
    subprocess.run(["pbcopy"], input=conf["SYNC_TOKEN"].encode(), env={**os.environ, "LANG": "en_US.UTF-8"}, check=False)
    print(f"Chave criada em {CONF} e copiada para a área de transferência.")
    print("Cole no Supabase: Edge Functions → Secrets → nome SYNC_TOKEN → valor (cmd+V).")


def col_idx(col):
    n = 0
    for ch in col:
        n = n * 26 + ord(ch) - 64
    return n


def ler_aba(caminho, aba, col_ini, col_fim):
    z = zipfile.ZipFile(caminho)
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    alvo = None
    for s in wb.find("m:sheets", NS):
        if s.get("name") == aba:
            rid = s.get("{%s}id" % NS["r"])
            for r in rels:
                if r.get("Id") == rid:
                    alvo = r.get("Target").lstrip("/")
    if not alvo:
        raise SystemExit(f"Aba '{aba}' não encontrada na planilha.")
    alvo = alvo if alvo.startswith("xl/") else "xl/" + alvo
    calc = wb.find("m:calcPr", NS)
    recalc_pendente = calc is not None and calc.get("fullCalcOnLoad") in ("1", "true")
    a, b = col_idx(col_ini), col_idx(col_fim)
    if b - a != 11:
        raise SystemExit("O intervalo de colunas precisa ter 12 meses (ex.: E:P).")
    linhas = {}
    for c in ET.fromstring(z.read(alvo)).iter("{%s}c" % NS["m"]):
        m = re.match(r"([A-Z]+)(\d+)$", c.get("r", ""))
        if not m or c.get("t") in ("s", "str", "inlineStr", "e", "b"):
            continue
        ci = col_idx(m.group(1))
        if not (a <= ci <= b):
            continue
        v = c.find("m:v", NS)
        if v is None or v.text is None:
            continue
        try:
            num = float(v.text)
        except ValueError:
            continue
        linhas.setdefault(m.group(2), [0.0] * 12)[ci - a] = round(num, 2)
    return {k: v for k, v in linhas.items() if any(v)}, recalc_pendente


def site_conf():
    js = urllib.request.urlopen(urllib.request.Request(SITE + "/config.js", headers=UA), timeout=30).read().decode()
    url = re.search(r'supabaseUrl:\s*"([^"]+)"', js).group(1)
    anon = re.search(r'supabaseAnonKey:\s*"([^"]+)"', js).group(1)
    return url, anon


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--gerar-chave", action="store_true")
    p.add_argument("--empresa")
    p.add_argument("--planilha")
    p.add_argument("--ano", type=int)
    p.add_argument("--aba", default="Real. Orçamento")
    p.add_argument("--colunas", default="E:P", help="colunas de jan a dez (padrão E:P)")
    p.add_argument("--simular", action="store_true", help="mostra o que mudaria, sem gravar no site")
    a = p.parse_args()
    if a.gerar_chave:
        return gerar_chave()
    if not (a.empresa and a.planilha and a.ano):
        p.error("informe --empresa, --planilha e --ano")
    token = ler_conf().get("SYNC_TOKEN")
    if not token:
        raise SystemExit("Chave não encontrada. Rode primeiro: python3 tools/sync-planilha.py --gerar-chave")

    ini, fim = a.colunas.upper().split(":")
    linhas, recalc = ler_aba(a.planilha, a.aba, ini, fim)
    avisos = []
    if recalc:
        avisos.append("A planilha foi alterada fora do Excel e ainda não foi recalculada: valores de fórmulas que dependem de outras abas podem estar desatualizados até ela ser aberta e salva no Excel.")
    mod = datetime.fromtimestamp(os.path.getmtime(a.planilha), timezone.utc).isoformat()
    corpo = {"empresa": a.empresa, "ano": a.ano, "linhas": linhas, "arquivo": os.path.basename(a.planilha),
             "modificadoEm": mod, "simular": a.simular, "avisos": avisos}

    url, anon = site_conf()
    req = urllib.request.Request(url + "/functions/v1/sync-planilha", data=json.dumps(corpo).encode(), method="POST",
                                 headers={**UA, "Content-Type": "application/json", "Authorization": "Bearer " + anon,
                                          "apikey": anon, "x-sync-token": token})
    try:
        r = json.loads(urllib.request.urlopen(req, timeout=60).read().decode())
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Falha {e.code}: {e.read().decode()[:500]}")

    print(("SIMULAÇÃO — nada gravado" if r.get("simulado") else "Sincronizado") +
          f": {r['empresa']} {r['ano']} · {r['contas']} contas lidas · {r['alteracoes']} valores alterados")
    for m in r.get("mudancas", [])[:40]:
        print(f"  {m['conta']} mês {m['mes']:>2}: {m['de']:>12,.2f} → {m['para']:>12,.2f}")
    for c in r.get("conflitos", []):
        print(f"  ATENÇÃO lançamento no site difere da planilha: {c['conta']} mês {c['mes']} site {c['site']:,.2f} × planilha {c['planilha']}")
    for av in avisos:
        print("  Aviso:", av)


if __name__ == "__main__":
    main()
