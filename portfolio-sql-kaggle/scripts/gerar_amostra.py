#!/usr/bin/env python3
"""
Gera dados de AMOSTRA (sintéticos) com o mesmo layout dos CSVs do Kaggle.

Serve para rodar o pipeline completo sem conta no Kaggle (ex.: no CI).
Os números produzidos NÃO são os reais: para as análises de verdade,
baixe os datasets com scripts/baixar_kaggle.sh.

Sujeira proposital (a mesma que existe nos dados reais) para exercitar a
limpeza: espaços extras, caixa mista, acentos, duplicatas, nulos, datas em
formatos diferentes, cancelamentos, IDs como float etc.

Uso: python3 scripts/gerar_amostra.py [pasta_saida]   (padrão: data/amostra)
Só usa a biblioteca padrão; semente fixa = saída reprodutível.
"""
import csv
import random
import string
import sys
from datetime import datetime, timedelta
from pathlib import Path

rnd = random.Random(42)
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "data/amostra")


def hexid(n=32):
    return "".join(rnd.choice("0123456789abcdef") for _ in range(n))


def write(path, header, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)
    print(f"  {path} ({len(rows)} linhas)")


def ts(d):
    return d.strftime("%Y-%m-%d %H:%M:%S") if d else ""


# ---------------------------------------------------------------- Olist
def olist():
    out = OUT / "olist"
    estados = {
        "SP": ["sao paulo", "campinas", "santos", "São Paulo"],
        "RJ": ["rio de janeiro", "niteroi", "Niterói"],
        "MG": ["belo horizonte", "uberlandia", "juiz de fora"],
        "RS": ["porto alegre", "caxias do sul"],
        "PR": ["curitiba", "londrina"],
        "BA": ["salvador", "feira de santana"],
        "PE": ["recife"],
        "AM": ["manaus"],
    }
    pesos_uf = [40, 14, 12, 6, 6, 5, 3, 2]
    ufs = list(estados)
    coords = {"SP": (-23.5, -46.6), "RJ": (-22.9, -43.2), "MG": (-19.9, -43.9),
              "RS": (-30.0, -51.2), "PR": (-25.4, -49.3), "BA": (-12.9, -38.5),
              "PE": (-8.0, -34.9), "AM": (-3.1, -60.0)}

    def local():
        uf = rnd.choices(ufs, pesos_uf)[0]
        return uf, rnd.choice(estados[uf]), f"{rnd.randint(1000, 99999):05d}"

    categorias = [("beleza_saude", "health_beauty"), ("cama_mesa_banho", "bed_bath_table"),
                  ("esporte_lazer", "sports_leisure"), ("informatica_acessorios", "computers_accessories"),
                  ("moveis_decoracao", "furniture_decor"), ("utilidades_domesticas", "housewares"),
                  ("relogios_presentes", "watches_gifts"), ("telefonia", "telephony"),
                  ("brinquedos", "toys"), ("automotivo", "auto"),
                  ("pc_gamer", None)]  # categoria sem tradução (existe no real)
    write(out / "product_category_name_translation.csv",
          ["product_category_name", "product_category_name_english"],
          [(c, e) for c, e in categorias if e])

    produtos = []
    for _ in range(600):
        cat = rnd.choice(categorias)[0] if rnd.random() > 0.02 else ""
        produtos.append((hexid(), cat,
                         rnd.randint(10, 70) if cat else "", rnd.randint(50, 3000) if cat else "",
                         rnd.randint(1, 8) if cat else "", rnd.randint(50, 30000),
                         rnd.randint(10, 100), rnd.randint(2, 100), rnd.randint(6, 100)))
    write(out / "olist_products_dataset.csv",
          ["product_id", "product_category_name", "product_name_lenght", "product_description_lenght",
           "product_photos_qty", "product_weight_g", "product_length_cm", "product_height_cm",
           "product_width_cm"], produtos)

    vendedores = []
    for _ in range(120):
        uf, cid, cep = local()
        vendedores.append((hexid(), cep, cid, uf))
    write(out / "olist_sellers_dataset.csv",
          ["seller_id", "seller_zip_code_prefix", "seller_city", "seller_state"], vendedores)
    # poucos vendedores concentram as vendas (Pareto)
    peso_vend = [1 / (i + 1) ** 0.9 for i in range(len(vendedores))]
    peso_prod = [1 / (i + 1) ** 0.7 for i in range(len(produtos))]

    # clientes: customer_unique_id = pessoa; customer_id = 1 por pedido
    pessoas = []
    for _ in range(2600):
        uf, cid, cep = local()
        pessoas.append((hexid(), uf, cid, cep))

    geo = []
    for p in pessoas + [(v[0], v[3], v[2], v[1]) for v in vendedores]:
        lat, lng = coords[p[1]]
        for _ in range(rnd.randint(1, 3)):  # vários pontos por CEP (como no real)
            geo.append((p[3], round(lat + rnd.uniform(-.3, .3), 6), round(lng + rnd.uniform(-.3, .3), 6),
                        p[2], p[1]))
    write(out / "olist_geolocation_dataset.csv",
          ["geolocation_zip_code_prefix", "geolocation_lat", "geolocation_lng",
           "geolocation_city", "geolocation_state"], geo)

    clientes, pedidos, itens, pagamentos, reviews = [], [], [], [], []
    inicio = datetime(2016, 10, 1)
    for pessoa in pessoas:
        n_ped = rnd.choices([1, 2, 3, 4], [85, 10, 4, 1])[0]
        primeira = inicio + timedelta(days=rnd.uniform(0, 690))
        for k in range(n_ped):
            compra = primeira + timedelta(days=rnd.uniform(0, 200) * k)
            if compra > datetime(2018, 9, 3):
                continue
            customer_id, order_id = hexid(), hexid()
            clientes.append((customer_id, pessoa[0], pessoa[3], pessoa[2], pessoa[1]))
            status = rnd.choices(["delivered", "shipped", "canceled", "unavailable", "invoiced",
                                  "processing"], [92, 3, 2, 1, 1, 1])[0]
            aprov = compra + timedelta(hours=rnd.uniform(0.1, 48)) if status != "canceled" or rnd.random() < .5 else None
            dist = {"SP": 6, "RJ": 10, "MG": 10, "PR": 11, "RS": 13, "BA": 17, "PE": 19, "AM": 25}[pessoa[1]]
            estimada = (compra + timedelta(days=dist + rnd.randint(8, 18))).replace(hour=0, minute=0, second=0)
            transp = aprov + timedelta(days=rnd.uniform(0.5, 5)) if aprov and status in ("delivered", "shipped") else None
            entrega = None
            if status == "delivered" and transp:
                entrega = transp + timedelta(days=max(0.5, rnd.gauss(dist, dist * 0.45)))
                if rnd.random() < 0.003:
                    entrega = None  # "delivered" sem data de entrega (existe no real)
            pedidos.append((order_id, customer_id, status, ts(compra), ts(aprov), ts(transp), ts(entrega),
                            ts(estimada)))

            total = 0.0
            for item in range(1, rnd.choices([1, 2, 3], [88, 9, 3])[0] + 1):
                prod = rnd.choices(produtos, peso_prod)[0]
                vend = rnd.choices(vendedores, peso_vend)[0]
                preco = round(rnd.lognormvariate(4.3, 0.8), 2)
                frete = round(rnd.uniform(7, 45), 2)
                total += preco + frete
                itens.append((order_id, item, prod[0], vend[0], ts(compra + timedelta(days=6)), preco, frete))

            tipo = rnd.choices(["credit_card", "boleto", "voucher", "debit_card"], [74, 19, 5, 2])[0]
            if tipo == "voucher" and rnd.random() < .5:  # voucher + cartão = 2 pagamentos
                v = round(total * rnd.uniform(.1, .5), 2)
                pagamentos += [(order_id, 1, "voucher", 1, v),
                               (order_id, 2, "credit_card", rnd.randint(1, 10), round(total - v, 2))]
            else:
                parcelas = rnd.randint(1, 10) if tipo == "credit_card" else 1
                pagamentos.append((order_id, 1, tipo, parcelas, round(total, 2)))

            if status == "delivered" or rnd.random() < .3:
                atraso = entrega and entrega > estimada
                nota = rnd.choices([1, 2, 3, 4, 5], [45, 12, 15, 13, 15] if atraso else [6, 3, 8, 20, 63])[0]
                msg = rnd.choice(["", "", "Produto chegou certinho", "Recomendo!", "Muito demorado,\n nao recebi",
                                  "Ótimo vendedor", "veio errado"])
                cria = (entrega or compra + timedelta(days=dist)) + timedelta(days=1)
                rid = hexid()
                reviews.append((rid, order_id, nota, "", msg, ts(cria.replace(hour=0, minute=0, second=0)),
                                ts(cria + timedelta(days=rnd.uniform(0.2, 3)))))
                if rnd.random() < .01:  # mesmo review_id em 2 pedidos (existe no real)
                    reviews.append((rid, hexid(), nota, "", msg, ts(cria), ts(cria + timedelta(days=1))))

    write(out / "olist_customers_dataset.csv",
          ["customer_id", "customer_unique_id", "customer_zip_code_prefix", "customer_city", "customer_state"],
          clientes)
    write(out / "olist_orders_dataset.csv",
          ["order_id", "customer_id", "order_status", "order_purchase_timestamp", "order_approved_at",
           "order_delivered_carrier_date", "order_delivered_customer_date", "order_estimated_delivery_date"],
          pedidos)
    write(out / "olist_order_items_dataset.csv",
          ["order_id", "order_item_id", "product_id", "seller_id", "shipping_limit_date", "price",
           "freight_value"], itens)
    write(out / "olist_order_payments_dataset.csv",
          ["order_id", "payment_sequential", "payment_type", "payment_installments", "payment_value"],
          pagamentos)
    write(out / "olist_order_reviews_dataset.csv",
          ["review_id", "order_id", "review_score", "review_comment_title", "review_comment_message",
           "review_creation_date", "review_answer_timestamp"], reviews)


# ------------------------------------------------------- Online Retail II
def online_retail():
    out = OUT / "online_retail"
    paises = ["United Kingdom"] * 12 + ["Germany", "France", "EIRE", "Spain", "Netherlands",
                                        "Belgium", "Portugal", "Australia", "Unspecified"]
    palavras = ["WHITE", "HEART", "HANGING", "LANTERN", "RED", "RETROSPOT", "BAG", "JUMBO", "CAKE",
                "STAND", "VINTAGE", "CHRISTMAS", "PARTY", "BUNTING", "MUG", "SET", "OF", "3", "TEA"]
    produtos = []
    for i in range(400):
        code = f"{rnd.randint(10000, 99999)}" + (rnd.choice(string.ascii_uppercase) if rnd.random() < .3 else "")
        desc = " ".join(rnd.sample(palavras, rnd.randint(3, 5)))
        produtos.append([code, desc, round(rnd.lognormvariate(1, .7), 2), desc])
    especiais = [("POST", "POSTAGE", 18.0), ("M", "Manual", 2.5), ("BANK CHARGES", "Bank Charges", 15.0),
                 ("AMAZONFEE", "AMAZON FEE", 300.0), ("DOT", "DOTCOM POSTAGE", 10.0)]
    clientes = [(f"{12346 + i}.0", rnd.choice(paises)) for i in range(900)]
    peso_cli = [1 / (i + 1) ** 0.6 for i in range(len(clientes))]
    rows, inv_n = [], 489434
    t = datetime(2009, 12, 1, 7, 45)
    fim = datetime(2011, 12, 9, 12, 50)
    vendas_cli = []  # p/ gerar devoluções que referenciam compras reais
    while t < fim:
        t += timedelta(minutes=rnd.expovariate(1 / 95))
        if t.hour < 7 or t.hour > 19 or t.weekday() == 5:  # loja não fatura no sábado
            continue
        anonimo = rnd.random() < .2
        cid, pais = ("", "United Kingdom") if anonimo else rnd.choices(clientes, peso_cli)[0]
        inv_n += 1
        linhas = []
        for prod in rnd.sample(produtos, rnd.randint(1, 18)):
            if rnd.random() < .0005:  # mudança de descrição do produto (SCD tipo 2)
                prod[1] = prod[3] + rnd.choice([" DESIGN", " LARGE", " SMALL", ""])
            qtd = rnd.choice([1, 2, 3, 4, 6, 12, 12, 24, 48]) if rnd.random() > .001 else 80995
            preco = prod[2] * (0.85 if qtd >= 12 else 1)
            linhas.append((str(inv_n), prod[0], prod[1] if rnd.random() > .002 else "", qtd,
                           ts(t), f"{preco:.2f}", cid, pais))
        if rnd.random() < .3:
            code, desc, preco = rnd.choice(especiais[:2])
            linhas.append((str(inv_n), code, desc, 1, ts(t), f"{preco:.2f}", cid, pais))
        if rnd.random() < .02:  # linha duplicada exata (existe no real)
            linhas.append(linhas[0])
        rows += linhas
        if cid:
            vendas_cli.append(linhas)
        # cancelamento (Invoice com prefixo C, quantidade negativa)
        if vendas_cli and rnd.random() < .06:
            orig = rnd.choice(vendas_cli[-200:])
            l = rnd.choice(orig)
            q = -rnd.randint(1, abs(int(l[3])))
            rows.append(("C" + str(inv_n + 900000), l[1], l[2], q, ts(t), l[5], l[6], l[7]))
        # ajuste de estoque sem cliente e preço zero / "Adjust bad debt"
        if rnd.random() < .01:
            rows.append((str(inv_n) + "A" if rnd.random() < .3 else str(inv_n + 1), rnd.choice(produtos)[0],
                         rnd.choice(["?", "damaged", "missing", "Given away"]), -rnd.randint(1, 50), ts(t),
                         "0.00", "", "United Kingdom"))
    write(out / "online_retail_II.csv",
          ["Invoice", "StockCode", "Description", "Quantity", "InvoiceDate", "Price", "Customer ID", "Country"],
          rows)


# --------------------------------------------------------------- Netflix
def netflix():
    out = OUT / "netflix"
    primeiros = ["Ana", "Rajiv", "Kim", "Carlos", "Emma", "Ryan", "Priya", "Wagner", "Alice", "Lee",
                 "Julia", "Tom", "Penélope", "Javier", "Morgan", "Kareena", "Selton", "Bae", "Idris",
                 "Lupita", "Chidi", "Yuki", "Sofia", "Diego", "Amara", "Hiro", "Fatima", "Lucas"]
    sobrenomes = ["Souza", "Menon", "Ji-won", "Ramírez", "Stone", "Kapoor", "Moura", "Braga", "Min-ho",
                  "Roberts", "Hanks", "Cruz", "Bardem", "Freeman", "Mello", "Doona", "Elba", "Okafor",
                  "Tanaka", "García", "Khan", "Silva", "Park", "Nakamura", "Adeyemi", "Rossi"]
    nomes = sorted({f"{rnd.choice(primeiros)} {rnd.choice(sobrenomes)}" for _ in range(500)})
    peso_nomes = [1 / (i + 1) ** 0.5 for i in range(len(nomes))]
    rnd.shuffle(nomes)
    diretores = sorted({f"{rnd.choice(primeiros)} {rnd.choice(sobrenomes)}" for _ in range(150)})
    rnd.shuffle(diretores)

    def amostra(pop, pesos, k):
        out = []
        while len(out) < k:
            n = rnd.choices(pop, pesos)[0]
            if n not in out:
                out.append(n)
        return out
    paises = ["United States", "India", "United Kingdom", "Brazil", "South Korea", "Spain", "Japan",
              "France", "Mexico", "Canada", "Nigeria"]
    generos_f = ["Dramas", "Comedies", "International Movies", "Action & Adventure", "Documentaries",
                 "Thrillers", "Romantic Movies", "Horror Movies", "Independent Movies"]
    generos_s = ["International TV Shows", "TV Dramas", "Crime TV Shows", "Docuseries", "Kids' TV",
                 "TV Comedies", "Reality TV", "Korean TV Shows"]
    ratings = ["TV-MA", "TV-14", "TV-PG", "R", "PG-13", "TV-Y7", "TV-Y", "PG", "TV-G", "NR", "G"]
    meses = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
             "October", "November", "December"]
    rows = []
    for i in range(1, 2501):
        filme = rnd.random() < .7
        ano = rnd.choices(range(1960, 2022), [1] * 40 + [6] * 22)[0]
        # entrada no catálogo concentrada em 2016-2021, como no real
        ano_add = max(ano, rnd.choices(range(2008, 2022), [1, 1, 1, 1, 2, 3, 5, 10, 20, 30, 35, 33, 30, 20])[0])
        add = min(datetime(ano_add, 1, 1) + timedelta(days=rnd.randint(0, 364)), datetime(2021, 9, 25))
        date_added = f"{meses[add.month - 1]} {add.day}, {add.year}"
        if rnd.random() < .05:
            date_added = " " + date_added  # espaço à esquerda (existe no real)
        if rnd.random() < .01:
            date_added = ""
        dur = f"{rnd.randint(70, 180)} min" if filme else (
            f"{rnd.choices(range(1, 9), [60, 15, 8, 5, 4, 3, 3, 2])[0]} Season")
        if not filme and not dur.startswith("1 "):
            dur += "s"
        rating = rnd.choice(ratings) if rnd.random() > .01 else ""
        if filme and i % 997 == 0:  # rating com a duração e duration vazia (bug conhecido do real)
            rating, dur = dur, ""
        cast = ", ".join(amostra(nomes, peso_nomes, rnd.randint(1, 8))) if rnd.random() > .09 else ""
        diretor = ", ".join(amostra(diretores, peso_nomes[:len(diretores)], rnd.choices([1, 2], [92, 8])[0])) if (
            filme and rnd.random() > .05) or rnd.random() < .1 else ""
        pais = ", ".join(rnd.sample(paises, rnd.choices([1, 2, 3], [80, 15, 5])[0])) if rnd.random() > .09 else ""
        if pais and rnd.random() < .01:
            pais += ","  # vírgula sobrando (existe no real)
        gen = ", ".join(rnd.sample(generos_f if filme else generos_s, rnd.randint(1, 3)))
        titulo = f"{rnd.choice(['The', 'A', 'O', 'La', ''])} {rnd.choice(['Last', 'Secret', 'Lost', 'Midnight', 'Cidade', 'Amor', 'Dark', 'Blue'])} {rnd.choice(['Road', 'Kingdom', 'Story', 'Game', 'Heart', 'River', 'Night'])} {i}".strip()
        desc = f"In this {'film' if filme else 'series'}, a {rnd.choice(['detective', 'family', 'chef', 'teen', 'soldier'])} faces a {rnd.choice(['murder', 'love story', 'heist', 'war', 'competition'])}."
        rows.append((f"s{i}", "Movie" if filme else "TV Show", titulo, diretor, cast, pais, date_added,
                     ano, rating, dur, gen, desc))
    write(out / "netflix_titles.csv",
          ["show_id", "type", "title", "director", "cast", "country", "date_added", "release_year", "rating",
           "duration", "listed_in", "description"], rows)


if __name__ == "__main__":
    print(f"Gerando amostra em {OUT}/")
    olist()
    online_retail()
    netflix()
