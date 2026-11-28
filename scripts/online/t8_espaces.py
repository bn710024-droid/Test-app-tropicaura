"""
DEUX ESPACES (Particuliers / Pros), fiche pro, programmes, correctifs — en ligne, éléments TEST.

Un produit TEST dans chaque espace (créés puis supprimés). Vérifie : masquer d'un côté ne change
rien de l'autre ; la mangue visible pour un pro en France ; prix pros en € (FR), $ (US), F CFA
(MA), « Prix sur demande », avion ≠ bateau ; compte à rebours ; galerie ; programme reçu dans la
tour ; et chaque correctif (tour et application).

    python scripts/online/t8_espaces.py [APP] [TOUR]
"""
import datetime, re, time
from playwright.sync_api import sync_playwright
from common import (SHOTS, TOUR, api, body, check, labels, new_page, open_product, save_results, search, signup)
from t7_b2c import norm, pager

B2C_ID, PRO_ID = 'test-esp-b2c', 'test-esp-pro'
B2C_NAME, PRO_NAME = 'Produit TEST ESP', 'Produit TEST PRO'
START = (datetime.date.today() + datetime.timedelta(days=10)).isoformat()
G = lambda exw=None, fob=None, on=True: {'offered': on, 'EXW': exw, 'FOB': fob}  # noqa: E731
OFF = {'offered': False, 'EXW': None, 'FOB': None}


def create_b2c():
    packs = [
        {'label': f'Sachet {k} TEST', 'qty': q, 'unit': 'g', 'prices': {'XOF': 1000 + q, 'EUR': 2 + q / 100, 'USD': 3 + q / 100}, 'step': 1,
         'available': True, 'countries': {'mode': 'zone', 'list': []}, 'is_default': k == 'A'}
        for k, q in (('A', 100), ('B', 200), ('C', 300))
    ]
    return api('POST', '/api/products?espace=b2c', {
        'id': B2C_ID, 'name': B2C_NAME, 'variety': '', 'category': 'transformes', 'origin': 'Sénégal', 'description': 'Produit de test, supprimé à la fin.',
        'photo_asset': 'baobab', 'photo_url': None, 'photo_ratio': 1, 'tint': '#7AAA2C', 'months': list(range(1, 13)), 'available': True, 'bio': False,
        'is_example': False, 'wholesale': [], 'zone': {'mode': 'all', 'except': []},
        'retail': {'kind': 'emballe', 'active': True, 'price': None, 'unit': 'unit', 'unitLabel': 'la pièce', 'noun': ['pièce', 'pièces'], 'step': 1, 'min': None, 'max': None},
        'packagings': packs})


def create_pro():
    return api('POST', '/api/products?espace=b2b', {
        'id': PRO_ID, 'name': PRO_NAME, 'variety': 'Kent', 'category': 'exotiques-pro', 'origin': 'Sénégal', 'description': 'Produit pro de test, supprimé à la fin.',
        'photo_asset': 'mangue', 'photo_url': None, 'photo_ratio': 1, 'tint': '#E0A030', 'months': list(range(1, 13)), 'available': True, 'bio': False, 'is_example': False,
        'pro': {
            'status': 'bientot', 'campaign': {'start': START, 'end': None}, 'volume': {'amount': 40, 'unit': 'tonnes'},
            'varieties': ['Kent TEST'], 'calibres': ['8', '10'], 'packaging': 'Carton de 4 kg', 'quality': 'Catégorie I',
            'offers': [
                {'mode': 'avion', 'active': True, 'min': 500, 'step': 500, 'max': 5000, 'exceptions': [],
                 'groups': {'eu': G(2, 2.5), 'na': G(3, None), 'af': G(1500, 1800), 'monde': OFF}},
                {'mode': 'bateau', 'active': True, 'min': 1, 'step': 1, 'max': 10, 'exceptions': [],
                 'groups': {'eu': G(1.2, 1.4), 'na': OFF, 'af': OFF, 'monde': OFF}},
            ],
            'countries': {'mode': 'all', 'list': []},
            'logistics': {'port': 'Dakar TEST', 'airport': 'AIBD TEST', 'station': 'Station TEST'},
            'terms': '30 % à la commande (TEST)', 'globalgap': True,
            'media': [{'kind': 'photo', 'url': f'{TOUR}/produce/mangue.webp', 'caption': 'Photo TEST'}],
            'programmes': True,
        }})


def wait_catalogs():
    for _ in range(15):
        a = api('GET', '/api/catalog?v=2&espace=b2c')
        b = api('GET', '/api/catalog?v=2&espace=b2b')
        if any(p['id'] == B2C_ID for p in a['products']) and any(p['id'] == PRO_ID for p in b['products']):
            time.sleep(12)  # cache de la tour (5 s + 5 s)
            return a, b
        time.sleep(2)
    return None, None


def cards(page):
    return [norm(l) for l in labels(page)]


def pro_checks(browser, code, country, phone, expect_card, offers_expected):
    ctx, A = new_page(browser)
    signup(A, 'pro', f'{code} Test PRO', phone, country)
    search(A, 'Mangue')
    mangue = any(l.startswith('Mangue') for l in cards(A))
    if code == 'FR':
        check('FR pro : la mangue est visible', mangue, '')
    search(A, 'TEST PRO')
    card = next((l for l in cards(A) if l.startswith(PRO_NAME)), '')
    check(f'{code} pro : carte au prix EXW dans sa devise ({expect_card})', expect_card in card, card[:90])
    open_product(A, 'TEST PRO', '^' + PRO_NAME)
    b = norm(body(A))
    modes = A.get_by_role('radio', name=re.compile('^Transport par')).count()
    check(f'{code} pro : modes proposés = {offers_expected}', modes == offers_expected or (offers_expected == 1 and modes == 0), f'{modes} mode(s)')
    if code == 'FR':
        check('FR pro : compte à rebours affiché', 'Début dans' in b, '')
        check('FR pro : badge GlobalG.A.P, volume, calibres, conditionnement', all(x in b for x in ('Certifié GlobalG.A.P', 'Volume annoncé : 40 tonnes', 'Calibre 8', 'Carton de 4 kg')), '')
        check('FR pro : logistique et conditions de paiement', 'Dakar TEST' in b and '30 % à la commande (TEST)' in b, '')
        check('FR pro : galerie (photo, plein écran au toucher)', A.get_by_role('button', name=re.compile('^Photo : Photo TEST')).count() == 1, '')
        A.get_by_role('radio', name=re.compile('^Transport par avion')).first.click()
        A.wait_for_timeout(600)
        avion = norm(body(A))
        A.get_by_role('radio', name=re.compile('^Transport par bateau')).first.click()
        A.wait_for_timeout(600)
        bateau = norm(body(A))
        check('FR pro : avion ≠ bateau (2,00 € / 1,20 € le kg)', '2,00 €' in avion and '1,20 €' in bateau, '')
        # Fin de fiche au-dessus du dégradé du quai
        A.mouse.move(195, 400)
        for _ in range(8):
            A.mouse.wheel(0, 900)
            A.wait_for_timeout(250)
        btn = A.get_by_role('button', name='Faire un programme').first.bounding_box()
        add = A.get_by_role('button', name=re.compile('^Ajouter .* à la demande')).last.bounding_box()
        check('correctif : fin de fiche pro au-dessus du dégradé', bool(btn and add and btn['y'] + btn['height'] <= add['y'] - 20), f'{btn} / {add}')
        # Programme
        A.get_by_role('button', name='Faire un programme').first.click()
        A.get_by_label('Quantité totale', exact=True).fill('12')
        A.get_by_label('Début', exact=True).fill('2027-01-15')
        A.get_by_role('checkbox', name='Calibre 10').click()
        A.get_by_role('button', name='Envoyer le programme').click()
        A.wait_for_timeout(3000)
        A.screenshot(path=str(SHOTS / 'online-t8-programme.png'))
    if code == 'US':
        check('US pro : FOB vide = « Prix sur demande »', 'Prix sur demande' in b or A.get_by_text('Prix sur demande').count() > 0 or _fob_on_request(A), '')
    A.screenshot(path=str(SHOTS / f'online-t8-pro-{code}.png'))
    # Correctif : pas de faux texte « Prototype » dans la demande pro
    if code == 'FR':
        A.get_by_role('button', name='Retour').first.click()
        A.wait_for_timeout(500)
        A.get_by_role('tab', name=re.compile('Demandes')).click()
        A.wait_for_timeout(800)
        check('correctif : aucun texte « Prototype » côté pro', 'Prototype' not in body(A), '')
    ctx.close()


def _fob_on_request(page):
    sw = page.get_by_role('radio', name=re.compile('^Prix FOB'))
    if sw.count():
        sw.first.click()
        page.wait_for_timeout(500)
    return 'Prix sur demande' in norm(body(page))


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            r1, r2 = create_b2c(), create_pro()
            check('tour : produits TEST créés dans chaque espace', (r1 or {}).get('id') == B2C_ID and (r2 or {}).get('id') == PRO_ID, f"{(r1 or {}).get('error', '')} {(r2 or {}).get('error', '')}")
            a, b = wait_catalogs()
            check('catalogues séparés : TEST particuliers absent des pros, et l’inverse',
                  bool(a and b) and not any(p['id'] == PRO_ID for p in a['products']) and not any(p['id'] == B2C_ID for p in b['products']), '')

            # Masquer d'un côté ne change rien de l'autre
            api('PUT', '/api/products?espace=b2c', {'updates': [{'id': B2C_ID, 'changes': {'available': False}}]})
            pro = next(p for p in api('GET', '/api/products?espace=b2b') if p['id'] == PRO_ID)
            check('masquer côté Particuliers : le produit pro reste en vente', pro['available'] is True, '')
            cross = api('PUT', '/api/products?espace=b2b', {'updates': [{'id': B2C_ID, 'changes': {'available': False}}]})
            check('un espace ne peut pas toucher un produit de l’autre', not (cross.get('results') or [{}])[0].get('ok'), str(cross)[:80])
            api('PUT', '/api/products?espace=b2b', {'updates': [{'id': PRO_ID, 'changes': {'available': False}}]})
            b2c = next(p for p in api('GET', '/api/products') if p['id'] == B2C_ID)
            check('masquer côté Pros : le produit particuliers ne bouge pas', b2c['available'] is False and b2c['retail']['kind'] == 'emballe', '')
            api('PUT', '/api/products?espace=b2c', {'updates': [{'id': B2C_ID, 'changes': {'available': True}}]})
            api('PUT', '/api/products?espace=b2b', {'updates': [{'id': PRO_ID, 'changes': {'available': True}}]})
            wait_catalogs()

            # Pros : FR (€), US ($), MA (F CFA)
            pro_checks(browser, 'FR', 'France', '+33 6 00 00 00 81', '2,00 €', 2)
            pro_checks(browser, 'US', 'États-Unis', '+1 202 555 0182', '3,00 $', 1)
            pro_checks(browser, 'MA', 'Maroc', '+212 6 00 00 00 83', '1 500 F CFA', 1)

            prog = None
            for _ in range(8):
                prog = next((o for o in api('GET', '/api/orders')['orders'] if o.get('kind') == 'programme' and 'Test PRO' in (o['customer'].get('name') or '')), None)
                if prog:
                    break
                time.sleep(2)
            check('programme reçu dans la tour (Pros › Programmes)', bool(prog) and prog['programme']['quantity'] == 12 and prog['programme']['calibres'] == ['10'], str(prog and prog.get('programme'))[:120])

            # Particulier SN : moto, « Marché » entier, message « ajouté » retiré au panier, glisser souris
            ctx, P = new_page(browser)
            signup(P, 'particulier', 'Sali Test ESP', '+221 77 000 00 84', 'Sénégal')
            lab = P.locator('[data-testid="tab-label-home"] div[dir], [data-testid="tab-label-home"] div').last
            cut = P.evaluate("() => { const t=[...document.querySelectorAll('[data-testid=\"tab-label-home\"] *')].find(e=>e.textContent==='Marché' && e.children.length===0); return t ? t.scrollWidth - t.clientWidth : -1 }")
            check('correctif : « Marché » n’est plus coupé', cut == 0, f'débord {cut}px')
            check('correctif : produit pro invisible pour un particulier', not any(l.startswith(PRO_NAME) for l in cards(P)), '')
            open_product(P, 'TEST ESP', '^' + B2C_NAME)
            P.mouse.move(195, 400)
            P.mouse.wheel(0, 250)
            P.wait_for_timeout(700)
            row = P.get_by_role('radiogroup', name=re.compile('^Formats disponibles')).first.bounding_box()
            before = [P.get_by_role('radio', name=re.compile(f'^Sachet {k} TEST')).first.get_attribute('aria-checked') for k in 'ABC']
            y = row['y'] + row['height'] / 2
            P.mouse.move(row['x'] + row['width'] - 20, y)
            P.mouse.down()
            P.mouse.move(row['x'] + 20, y, steps=12)
            P.mouse.up()
            P.wait_for_timeout(900)
            after = [P.get_by_role('radio', name=re.compile(f'^Sachet {k} TEST')).first.get_attribute('aria-checked') for k in 'ABC']
            check('correctif : glisser à la souris ne choisit pas d’emballage', before == after, f'{before} → {after}')
            P.get_by_role('button', name=re.compile('^Ajouter .* au panier')).last.click()
            P.wait_for_timeout(500)
            P.get_by_role('button', name='Ouvrir le panier').first.click()
            P.wait_for_timeout(1200)
            check('correctif : le message « ajouté » ne chevauche plus le titre du panier', P.locator('[role="alert"]').count() == 0, '')
            P.get_by_role('button', name=re.compile('^Commander')).click()
            P.get_by_role('heading', name='Votre commande').wait_for(timeout=15000)
            moto = False
            for _ in range(10):  # police des icônes chargée à la demande
                P.wait_for_timeout(1000)
                moto = P.evaluate("() => [...document.querySelectorAll('[role=radio]')].some(r => (r.getAttribute('aria-label')||'').startsWith('Avec transport, Livraison à domicile') && [...r.querySelectorAll('*')].some(e => /material/i.test(getComputedStyle(e).fontFamily)))")
                if moto:
                    break
            check('correctif : Sénégal, livraison à domicile avec une icône moto', moto, '')
            P.get_by_role('tab', name=re.compile('Profil')).count()
            ctx.close()
            ctx, P = new_page(browser)
            signup(P, 'particulier', 'Pia Test ESP', '+221 77 000 00 85', 'Sénégal')
            P.get_by_role('tab', name=re.compile('Profil')).click()
            P.get_by_text('Vos données').wait_for(timeout=10000)
            check('correctif : plus de carte « Tour de contrôle » dans le Profil', P.get_by_text('Tour de contrôle').count() == 0, '')
            ctx.close()

            # Tour : panneau latéral, « Client à prévenir », devise des prix pros, textes
            if prog:
                api('PUT', '/api/orders', {'id': prog['id'], 'stage': 'livree'})
            T_ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
            T = T_ctx.new_page()
            T.goto(f'{TOUR}/#/pros/commandes/programmes', timeout=90000)
            T.get_by_text('Programmes').first.wait_for(timeout=60000)
            T.wait_for_timeout(3000)
            card = T.get_by_role('button', name=re.compile('Test PRO')).first
            if card.count():
                check('correctif : « Client à prévenir » absent d’un programme livré', 'Client à prévenir' not in (card.inner_text() or ''), '')
                card.click()
                T.wait_for_timeout(900)
                box = T.get_by_role('dialog').first.bounding_box()
                check('correctif : fiche commande en panneau latéral de 480 px', bool(box) and abs(box['width'] - 480) < 2 and abs(box['x'] + box['width'] - 1440) < 2, str(box))
                T.screenshot(path=str(SHOTS / 'online-t8-panneau.png'))
                T.keyboard.press('Escape')
            else:
                check('tour : programme TEST listé dans Pros › Programmes', False, 'carte introuvable')
            T.goto(f'{TOUR}/#/pros/prix', timeout=90000)
            T.get_by_label(re.compile(f'^Prix EXW de {PRO_NAME}, Avion, Europe')).first.wait_for(timeout=60000)
            pad = T.evaluate(f"() => {{ const i=[...document.querySelectorAll('input')].find(e=>e.getAttribute('aria-label')===null && false) ; const lab=[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Prix EXW de {PRO_NAME}, Avion, Europe')); const inp=lab.querySelector('input'); const suf=lab.querySelector('span:last-child'); return [parseFloat(getComputedStyle(inp).paddingRight), suf.getBoundingClientRect().width] }}")
            check('correctif : la devise ne chevauche plus le chiffre (prix pros)', pad[0] >= pad[1] + 12, str(pad))
            T.goto(f'{TOUR}/#/particuliers/publications', timeout=90000)
            T.wait_for_timeout(4000)
            tb = body(T)
            check('correctif : textes obsolètes retirés (publications)', 'vidéos de démonstration' not in tb and 'pas encore affichées' not in tb and 'image sans produit' not in tb, '')
            T_ctx.close()
        finally:
            for o in api('GET', '/api/orders')['orders']:
                if 'Test PRO' in (o['customer'].get('name') or '') or 'Test ESP' in (o['customer'].get('name') or ''):
                    api('DELETE', '/api/orders', {'id': o['id']})
            for c in api('GET', '/api/orders?vue=paniers').get('carts', []):
                if 'Test ESP' in (c['account'].get('name') or '') or 'Test PRO' in (c['account'].get('name') or ''):
                    api('DELETE', '/api/orders', {'cartId': c['id']})
            api('DELETE', '/api/products?espace=b2c', {'id': B2C_ID})
            api('DELETE', '/api/products?espace=b2b', {'id': PRO_ID})
            left = [p['id'] for p in api('GET', '/api/products') + api('GET', '/api/products?espace=b2b') if p['id'] in (B2C_ID, PRO_ID)]
            check('nettoyage : produits, commandes, programmes et paniers TEST supprimés', not left, left)
            browser.close()
    save_results('t8')


if __name__ == '__main__':
    run()
