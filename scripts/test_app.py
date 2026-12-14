import re, sys, threading, http.server, socketserver, pathlib
from playwright.sync_api import sync_playwright

def search(page, text):
    """La recherche est repliée en bouton rond : on l'ouvre, puis on écrit."""
    button = page.get_by_role('button', name='Ouvrir la recherche')
    field = page.get_by_label('Rechercher un fruit ou un légume')
    button.or_(field).first.wait_for()
    if button.count():
        button.first.click()
    page.get_by_label('Rechercher un fruit ou un légume').fill(text)


def open_cart(page):
    """Le panier s'ouvre par la fiche produit, ou par la barre du bas."""
    button = page.get_by_role('button', name='Ouvrir le panier')
    tab = page.get_by_role('tab', name=re.compile('^Panier'))
    (button if button.count() and button.first.is_visible() else tab).first.click()


DIST = pathlib.Path(__file__).resolve().parent.parent / 'dist'

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(DIST), **kw)
    def translate_path(self, path):
        p = super().translate_path(path)
        if not pathlib.Path(p).exists():
            return str(DIST / 'index.html')
        return p
    def log_message(self, *a):
        pass

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.ThreadingTCPServer(('127.0.0.1', 8899), Handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

RESULTS = []
def check(name, ok, extra=''):
    RESULTS.append((name, ok, extra))
    print(('PASS' if ok else 'FAIL'), name, extra)

def swipe(page, dx, y=320):
    page.mouse.move(195, y)
    page.mouse.down()
    steps = 10
    for i in range(1, steps + 1):
        page.mouse.move(195 + dx * i / steps, y, steps=2)
        page.wait_for_timeout(16)
    page.mouse.up()

with sync_playwright() as pw:
    browser = pw.chromium.launch()

    # ─────────── Mobile retail
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True,
                              device_scale_factor=2, is_mobile=True)
    page = ctx.new_page()
    page.goto('http://127.0.0.1:8899/')
    page.get_by_role('button', name='Créer mon compte').first.click(timeout=30000)
    # Étape 1 : cliquer « Particulier » ouvre directement « Vos informations »
    page.get_by_role('radio', name=re.compile('^Particulier')).click()
    page.get_by_text('Vos informations').first.wait_for(timeout=10000)
    check('signup: progress bar step 2', page.get_by_text('Étape 2 sur 4').count() >= 1)
    page.get_by_label('Votre nom').fill('Test Mobile')
    # Pays obligatoire : « Continuer » sans pays le signale.
    page.get_by_role('button', name='Continuer').click()
    page.wait_for_timeout(400)
    check('signup: country required', page.get_by_text(re.compile('Choisissez votre pays')).count() >= 1)
    page.get_by_label('Numéro de téléphone').fill('+221 77 111 22 33')
    page.get_by_role('button', name='Choisir votre pays').click()
    page.get_by_label('Rechercher un pays').fill('Sénégal')
    page.wait_for_timeout(300)
    page.get_by_role('radio', name=re.compile('^Sénégal')).first.click()
    page.get_by_role('button', name='Continuer').click()
    page.get_by_text('Choix de connexion').first.wait_for(timeout=10000)
    page.get_by_role('radio', name=re.compile('^Numéro de téléphone')).click()
    page.get_by_role('button', name='Continuer').click()
    page.get_by_text('Recommandez Tropicaura').wait_for(timeout=10000)
    check('signup: progress bar step 4', page.get_by_text('Étape 4 sur 4').count() >= 1)
    page.get_by_role('button', name=re.compile('^Entrer dans l')).click()
    page.get_by_text('Tout l’étal').wait_for(timeout=30000)
    check('home loads (retail)', True)
    check('hero removed until announcements', page.get_by_role('button', name='Voir la mangue').count() == 0
          and page.get_by_text(re.compile('Campagne (à venir|en cours)')).count() == 0)
    fb = page.get_by_role('button', name='Rayon Séchés').bounding_box()
    sb = page.get_by_text('En ce moment').first.bounding_box()
    check('filters moved to top', fb is not None and sb is not None and fb['y'] < 260 and fb['y'] < sb['y'])
    page.screenshot(path='/tmp/shot-hero.png')

    seches = page.get_by_role('button', name='Rayon Séchés')
    trans = page.get_by_role('button', name='Rayon Transformés')
    check('category Séchés visible', seches.count() == 1)
    check('category Transformés visible', trans.count() == 1)

    seches.click()
    page.get_by_text('2 produits').wait_for(timeout=10000)
    check('Séchés filters to 2 products', page.get_by_text('Mangue séchée').count() >= 1
          and page.get_by_text('Ananas séché').count() >= 1)
    trans.click()
    page.get_by_text('2 produits').wait_for(timeout=10000)
    check('Transformés filters to 2 products', page.get_by_text('Poudre de Baobab').count() >= 1)

    search(page, 'baobab')
    page.get_by_text('Résultats').wait_for(timeout=10000)
    check('search finds baobab', page.get_by_text('Poudre de Baobab').count() >= 1)
    search(page, '')
    page.get_by_role('button', name='Rayon Tout').click()
    page.wait_for_timeout(400)

    page.get_by_role('button', name=re.compile('^Mangue séchée')).first.click()
    page.get_by_text('Choisissez votre format').wait_for(timeout=15000)
    check('format section on mobile sheet', True)
    check('no demo text shown to clients', page.get_by_text('Données de démonstration').count() == 0)
    sachet = page.get_by_role('radio', name=re.compile('^Sachet'))
    pot = page.get_by_role('radio', name=re.compile('^Pot'))
    initial = page.get_by_role('radio', name=re.compile('^Produit initial'))
    check('sachet + pot cards', sachet.count() == 1 and pot.count() == 1)
    check('mangue: carton packaging card', page.get_by_role('radio', name=re.compile('^Carton')).count() == 1)
    check('no packaging preselected at open', initial.count() == 1
          and 'true' in (initial.first.get_attribute('aria-checked') or '')
          and 'false' in (sachet.first.get_attribute('aria-checked') or ''))
    check('total 3,20 € initial product', page.get_by_text('3,20 €', exact=True).count() >= 1)
    # Descendre puis choisir un emballage : l'application remonte toute seule vers l'aperçu.
    page.mouse.move(195, 500)
    page.mouse.wheel(0, 500)
    page.wait_for_timeout(700)
    scrolled = page.evaluate("Math.max(0, ...[...document.querySelectorAll('div')].map(d => d.scrollTop))")
    pot.first.click()
    page.wait_for_timeout(1100)
    after = page.evaluate("Math.max(0, ...[...document.querySelectorAll('div')].map(d => d.scrollTop))")
    check('format choice scrolls back to top', scrolled > 100 and after < 60, f'before={scrolled} after={after}')
    page.wait_for_timeout(600)
    check('total 4,50 € after pot', page.get_by_text('4,50 €', exact=True).count() >= 1)
    page.get_by_role('button', name='Augmenter la quantité').last.click()
    page.wait_for_timeout(400)
    check('total 9,00 € qty 2 pots', page.get_by_text('9,00 €', exact=True).count() >= 1)
    page.screenshot(path='/tmp/shot-mobile-sheet.png')

    page.get_by_role('button', name=re.compile('^Ajouter .* au panier')).click()
    page.wait_for_timeout(700)
    open_cart(page)
    page.get_by_role('heading', name='MON PANIER').first.wait_for(timeout=10000)
    check('cart line shows format + unit', page.get_by_text(re.compile('Pot · 4,50')).count() >= 1
          and page.get_by_text(re.compile('4,50.*le pot')).count() >= 1)
    check('cart line total 9,00 €', page.get_by_text('9,00 €', exact=True).count() >= 1)
    page.screenshot(path='/tmp/shot-mobile-cart.png')

    # Carousel loop
    page.get_by_role('tab', name=re.compile('Marché')).click()
    page.wait_for_timeout(600)
    search(page, 'pomme')
    page.wait_for_timeout(500)
    page.get_by_role('button', name=re.compile('^Pomme Gala')).first.click()
    page.get_by_text('Dans le même rayon').wait_for(timeout=15000)
    check('pomme: no packaging section (none configured)', page.get_by_text('Choisissez votre format').count() == 0)
    check('pomme: initial sale per kg', page.get_by_text(re.compile('3,20.*kg')).count() >= 1)
    swipe(page, +260)
    page.wait_for_timeout(1300)
    bar = page.get_by_text('Piment', exact=True).count()
    check('swipe right loops to last product (Piment)', bar >= 1, f'count={bar}')
    page.screenshot(path='/tmp/shot-mobile-loop.png')
    swipe(page, -260)
    page.wait_for_timeout(1300)
    check('swipe left returns to Pomme', page.get_by_text('Pomme', exact=True).count() >= 1)
    swipe(page, -260)
    page.wait_for_timeout(1300)
    check('swipe left moves to next product', page.get_by_text('Poire', exact=True).count() >= 1)

    # Minimums configurés différents du palier : oignon 4 kg, courgette 1 kg
    page.get_by_role('button', name='Retour').first.click()
    page.wait_for_timeout(600)
    search(page, 'oignon')
    page.wait_for_timeout(500)
    page.get_by_role('button', name=re.compile('^Oignon rouge')).first.click()
    page.get_by_text('Dans le même rayon').wait_for(timeout=15000)
    check('oignon: quantité initiale = minimum 4 kg', page.get_by_text('4 kg', exact=True).count() >= 1
          and page.get_by_text('11,60 €', exact=True).count() >= 1)
    page.get_by_role('button', name='Retour').first.click()
    page.wait_for_timeout(600)
    search(page, 'courgette')
    page.wait_for_timeout(500)
    page.get_by_role('button', name=re.compile('^Courgette')).first.click()
    page.get_by_text('Dans le même rayon').wait_for(timeout=15000)
    check('courgette: quantité initiale = minimum 1 kg', page.get_by_text('1 kg', exact=True).count() >= 1
          and page.get_by_text('2,90 €', exact=True).count() >= 1)

    # Baobab : rien de coché à l'ouverture, choix du pot -> visuel + remontée, retour au produit initial
    page.get_by_role('button', name='Retour').first.click()
    page.wait_for_timeout(600)
    search(page, 'baobab')
    page.wait_for_timeout(500)
    page.get_by_role('button', name=re.compile('^Poudre de Baobab')).first.click()
    page.get_by_text('Choisissez votre format').wait_for(timeout=15000)
    check('baobab: rien de présélectionné (produit initial)', 'true' in (page.get_by_role('radio', name=re.compile('^Produit initial')).first.get_attribute('aria-checked') or ''))
    check('baobab: total initial 3,90 €', page.get_by_text('3,90 €', exact=True).count() >= 1)
    check('baobab: prix pays SN en XOF sur le sachet', page.get_by_text(re.compile('2[\s\u202F\u00A0]*500[\s\u202F\u00A0]*F')).count() >= 1)
    page.screenshot(path='/tmp/shot-baobab-sachet.png')
    page.mouse.move(195, 500)
    page.mouse.wheel(0, 500)
    page.wait_for_timeout(700)
    page.get_by_role('radio', name=re.compile('^Pot')).click()
    page.wait_for_timeout(1300)
    after_pot = page.evaluate("Math.max(0, ...[...document.querySelectorAll('div')].map(d => d.scrollTop))")
    check('baobab: pot choice scrolls to top', after_pot < 60, f'after={after_pot}')
    check('baobab: total 5,20 € pot', page.get_by_text('5,20 €', exact=True).count() >= 1)
    check('baobab: contenu 200 g par pot', page.get_by_text(re.compile('Contenu : 200[ \u00A0]g par pot')).count() >= 1)
    page.screenshot(path='/tmp/shot-baobab-pot.png')
    # Retour au produit initial plus bas dans la fiche
    page.get_by_role('radio', name=re.compile('^Produit initial')).click()
    page.wait_for_timeout(1200)
    check('baobab: retour au produit initial (3,90 €)', page.get_by_text('3,90 €', exact=True).count() >= 1)
    # Panier : produit initial + pot = deux lignes distinctes, jamais mélangées
    page.get_by_role('button', name=re.compile('^Ajouter .* au panier')).click()
    page.wait_for_timeout(500)
    page.get_by_role('radio', name=re.compile('^Pot')).click()
    page.wait_for_timeout(1000)
    page.get_by_role('button', name=re.compile('^Ajouter .* au panier')).click()
    page.wait_for_timeout(500)
    open_cart(page)
    page.wait_for_timeout(1000)
    check('cart: deux lignes distinctes (initial + pot)', page.get_by_text(re.compile('Pot · 5,20')).count() == 1
          and page.get_by_text('5,20 €', exact=True).count() >= 1 and page.get_by_text('3,90 €', exact=True).count() >= 1)
    check('cart: sous-total 18,10 € (9,00 mangue + 3,90 + 5,20)', page.get_by_text('18,10 €', exact=True).count() >= 1)
    page.screenshot(path='/tmp/shot-cart-mixed.png')

    # Ananas séché : l'emballage désactivé (Pot) n'est pas proposé
    page.get_by_role('tab', name=re.compile('Marché')).click()
    page.wait_for_timeout(700)
    search(page, 'ananas séché')
    page.wait_for_timeout(500)
    page.get_by_role('button', name=re.compile('^Ananas séché')).first.click()
    page.get_by_text('Choisissez votre format').wait_for(timeout=15000)
    check('ananas: disabled pot hidden', page.get_by_role('radio', name=re.compile('^Sachet')).count() == 1
          and page.get_by_role('radio', name=re.compile('^Pot')).count() == 0)

    # Bissap : section formats avec Sachet + Pot (pot sans prix fixé)
    page.get_by_role('button', name='Retour').first.click()
    page.wait_for_timeout(600)
    search(page, 'bissap')
    page.wait_for_timeout(500)
    page.get_by_role('button', name=re.compile('^Poudre de Bissap')).first.click()
    page.get_by_text('Choisissez votre format').wait_for(timeout=15000)
    bb = page.get_by_text('Choisissez votre format').first.bounding_box()
    check('format section visible without scrolling', bb is not None and bb['y'] < 844)
    check('bissap: sachet + pot cards', page.get_by_role('radio', name=re.compile('^Sachet')).count() == 1
          and page.get_by_role('radio', name=re.compile('^Pot')).count() == 1)
    check('bissap: pot price to complete', page.get_by_text('Prix à compléter').count() >= 1)

    # Desktop : la fiche (colonne centrée) montre aussi les formats
    page.set_viewport_size({'width': 1280, 'height': 900})
    page.wait_for_timeout(900)
    check('desktop: format section visible', page.get_by_text('Choisissez votre format').count() >= 1)
    check('desktop: dock total still there', page.get_by_text('Total', exact=True).count() >= 1)
    page.screenshot(path='/tmp/shot-desktop-sheet.png')
    page.get_by_role('button', name='Retour').first.click()
    page.wait_for_timeout(800)
    page.get_by_role('tab', name=re.compile('Profil')).click()
    page.get_by_text('Vos données').wait_for(timeout=10000)
    # Carte technique « Tour de contrôle » retirée du Profil (28/11/2026).
    check('profile: no technical control tower card', page.get_by_text('Tour de contrôle').count() == 0 and page.get_by_text('Non connecté').count() == 0)
    page.screenshot(path='/tmp/shot-profile-control.png')
    ctx.close()

    # ─────────── Pro (grossiste)
    ctx2 = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    page2 = ctx2.new_page()
    page2.goto('http://127.0.0.1:8899/')
    page2.get_by_role('button', name='Créer mon compte').first.click(timeout=30000)
    page2.get_by_role('radio', name=re.compile('^Professionnel')).click()
    page2.get_by_text('Votre activité').first.wait_for(timeout=10000)
    page2.get_by_label('Votre nom').fill('Test Pro')
    page2.get_by_label('Téléphone', exact=True).fill('+221 77 123 45 67')
    page2.get_by_role('button', name='Choisir votre pays').click()
    page2.get_by_label('Rechercher un pays').fill('Sénégal')
    page2.wait_for_timeout(300)
    page2.get_by_role('radio', name=re.compile('^Sénégal')).first.click()
    page2.get_by_role('button', name='Continuer').click()
    page2.get_by_role('radio', name=re.compile('^Numéro de téléphone')).click()
    page2.get_by_role('button', name='Continuer').click()
    page2.get_by_role('button', name=re.compile('^Entrer dans l')).click()
    page2.get_by_text('Catalogue professionnel').wait_for(timeout=30000)
    check('pro home loads', True)
    search(page2, 'ananas séché')
    page2.wait_for_timeout(500)
    page2.get_by_role('button', name=re.compile('^Ananas séché')).first.click()
    page2.get_by_text('Offre professionnelle').wait_for(timeout=15000)
    check('pro: per-offer container weight 18 000 kg', page2.get_by_text('18 000 kg par conteneur').count() >= 1)
    check('pro: container quick select 1..4', page2.get_by_role('button', name='Choisir 1 conteneur').count() == 1
          and page2.get_by_role('button', name='Choisir 4 conteneurs').count() == 1)
    check('pro: sea total computed 46 800,00 €', page2.get_by_text('46 800,00 €').count() >= 1)
    page2.screenshot(path='/tmp/shot-pro-bateau.png')
    page2.get_by_role('button', name='Retour').first.click()
    page2.wait_for_timeout(600)
    search(page2, 'mangue séchée')
    page2.wait_for_timeout(500)
    page2.get_by_role('button', name=re.compile('^Mangue séchée')).first.click()
    page2.get_by_text('Offre professionnelle').wait_for(timeout=15000)
    check('pro: avion min 500 kg paliers 500', page2.get_by_text('Minimum 500 kg, puis par paliers de 500 kg.').count() >= 1)
    check('pro: avion quick 500 kg chip', page2.get_by_role('button', name='Choisir 500 kg').count() == 1)
    page2.screenshot(path='/tmp/shot-pro-avion.png')
    page2.get_by_role('button', name='Retour').first.click()
    page2.wait_for_timeout(600)
    search(page2, 'baobab')
    page2.wait_for_timeout(500)
    page2.get_by_role('button', name=re.compile('^Poudre de Baobab')).first.click()
    page2.get_by_text('Offre professionnelle').wait_for(timeout=15000)
    check('pro: baobab price on request', page2.get_by_text('Prix sur demande').count() >= 1)
    ctx2.close()

    # ─────────── Visibilité par pays + livraison Sénégal
    ctx3 = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True,
                               locale='en-US', timezone_id='UTC',
                               geolocation={'latitude': 14.7167, 'longitude': -17.4677},
                               permissions=['geolocation'])
    page3 = ctx3.new_page()
    page3.goto('http://127.0.0.1:8899/')
    page3.get_by_role('button', name='Créer mon compte').first.click(timeout=30000)
    page3.get_by_role('radio', name=re.compile('^Particulier')).click()
    page3.get_by_text('Vos informations').first.wait_for(timeout=10000)
    page3.get_by_label('Votre nom').fill('Test Dakar')
    page3.get_by_label('Numéro de téléphone').fill('+1 202 555 0134')
    page3.get_by_role('button', name='Choisir votre pays').click()
    page3.get_by_label('Rechercher un pays').fill('États-Unis')
    page3.wait_for_timeout(300)
    page3.get_by_role('radio', name=re.compile('^États-Unis$')).first.click()
    page3.get_by_role('button', name='Continuer').click()
    page3.get_by_role('radio', name=re.compile('^Numéro de téléphone')).click()
    page3.get_by_role('button', name='Continuer').click()
    page3.get_by_role('button', name=re.compile('^Entrer dans l')).click()
    page3.get_by_text('Tout l’étal').wait_for(timeout=30000)

    # Phase de test (MVP_ALL_COUNTRIES) : tout est visible partout, même la mangue réglée pour le
    # Sénégal seul, vue ici depuis un appareil américain.
    search(page3, 'mangue')
    page3.wait_for_timeout(600)
    check('MVP: mangue réglée Sénégal visible aux US',
          page3.get_by_role('button', name=re.compile('^Mangue Kent')).count() >= 1
          and page3.get_by_role('button', name=re.compile('^Mangue séchée')).count() >= 1)
    search(page3, 'piment')
    page3.wait_for_timeout(600)
    check('visibility: monde_sauf FR piment visible in US',
          page3.get_by_role('button', name=re.compile('^Piment')).count() == 1)
    # Phase de test : l'emballage réglé pour le Sénégal est proposé aussi aux US
    search(page3, 'mangue séchée')
    page3.wait_for_timeout(500)
    page3.get_by_role('button', name=re.compile('^Mangue séchée')).first.click()
    page3.get_by_text('Choisissez votre format').wait_for(timeout=15000)
    check('MVP: emballage carton proposé aux US', page3.get_by_role('radio', name=re.compile('^Carton')).count() == 1)
    check('US: sachet au prix origine (EUR)', page3.get_by_text('3,20 €', exact=True).count() >= 1)
    page3.get_by_role('button', name='Retour').first.click()
    page3.wait_for_timeout(600)
    search(page3, 'baobab')
    page3.wait_for_timeout(500)
    page3.get_by_role('button', name=re.compile('^Poudre de Baobab')).first.click()
    page3.get_by_text('Choisissez votre format').wait_for(timeout=15000)
    check('US: baobab sachet en EUR (réglage SN non appliqué)', page3.get_by_text('3,90 €', exact=True).count() >= 1
          and page3.get_by_text(re.compile('F[\s\u202F\u00A0]*CFA')).count() == 0)
    page3.get_by_role('button', name='Retour').first.click()
    page3.wait_for_timeout(600)

    # Commande au Sénégal : livreurs moto + position partagée (accord explicite)
    search(page3, 'pomme')
    page3.wait_for_timeout(500)
    page3.get_by_role('button', name=re.compile('^Pomme Gala')).first.click()
    page3.get_by_text('Dans le même rayon').wait_for(timeout=15000)
    page3.get_by_role('button', name=re.compile('^Ajouter .* au panier')).click()
    page3.wait_for_timeout(500)
    open_cart(page3)
    page3.get_by_role('button', name=re.compile('^Commander')).click()
    page3.get_by_role('heading', name='Votre commande').wait_for(timeout=15000)
    check('checkout: pas de choix « pour moi / pour un proche » obligatoire, simple lien',
          page3.get_by_role('radio', name='Valider pour moi').count() == 0
          and page3.get_by_role('button', name='C’est pour un proche ?').count() == 1)
    check('checkout: numéro de l’inscription déjà rempli, sans e-mail', page3.get_by_text('+1 202 555 0134').count() >= 1
          and page3.get_by_label('E-mail', exact=True).count() == 0)
    page3.wait_for_timeout(1500)
    check('checkout: position demandée d’elle-même et enregistrée', page3.get_by_text(re.compile('Position enregistrée')).count() >= 1)
    page3.get_by_role('button', name=re.compile('Ajouter une adresse')).click()
    page3.get_by_label('Nom du destinataire').fill('Awa Diop')
    page3.get_by_role('button', name=re.compile('Pays')).click()
    page3.get_by_label('Rechercher un pays').fill('Sénégal')
    page3.wait_for_timeout(400)
    page3.get_by_role('radio', name=re.compile('^Sénégal')).first.click()
    page3.get_by_role('textbox', name='Adresse', exact=True).fill('12 Rue 10, Médina')
    page3.get_by_role('textbox', name='Ville', exact=True).fill('Dakar')
    page3.get_by_role('button', name=re.compile('Enregistrer l’adresse')).click()
    page3.wait_for_timeout(900)
    check('SN: livraison livreurs moto', page3.get_by_text(re.compile('livreurs \(moto\)')).count() >= 1)
    check('SN: forfait transport 6,00 €', page3.get_by_text('6,00 €').count() >= 1)
    page3.screenshot(path='/tmp/shot-sn-checkout.png')
    page3.get_by_role('button', name=re.compile('^Payer et confirmer')).click()
    page3.wait_for_timeout(2500)
    check('SN: succès avec position pour le livreur',
          page3.get_by_text(re.compile('position partagée pour le livreur')).count() >= 1)
    page3.screenshot(path='/tmp/shot-sn-success.png')
    # Suivi : la commande Sénégal démarre « En validation » (puis « Livreur en route » à l'expédition)
    page3.get_by_role('button', name='Suivre ma commande').click()
    page3.wait_for_timeout(1200)
    check('SN: order tracked', page3.get_by_text('En validation').count() >= 1)
    ctx3.close()

    # ─────────── Validation allégée : compte du Sénégal, sans adresse (position accordée, puis refusée)
    def sn_checkout(granted, shot):
        kw = dict(geolocation={'latitude': 14.6928, 'longitude': -17.4467}, permissions=['geolocation']) if granted else {}
        cx = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='fr-FR', timezone_id='Africa/Dakar', **kw)
        pg = cx.new_page()
        pg.goto('http://127.0.0.1:8899/')
        pg.get_by_role('button', name='Créer mon compte').first.click(timeout=30000)
        pg.get_by_role('radio', name=re.compile('^Particulier')).click()
        pg.get_by_label('Votre nom').fill('Test Sans Adresse')
        pg.get_by_label('Numéro de téléphone').fill('+221 77 555 44 33')
        pg.get_by_role('button', name='Choisir votre pays').click()
        pg.get_by_label('Rechercher un pays').fill('Sénégal'); pg.wait_for_timeout(300)
        pg.get_by_role('radio', name=re.compile('^Sénégal')).first.click()
        pg.get_by_role('button', name='Continuer').click()
        pg.get_by_role('radio', name=re.compile('^Numéro de téléphone')).click()
        pg.get_by_role('button', name='Continuer').click()
        pg.get_by_role('button', name=re.compile('^Entrer dans l')).click()
        pg.get_by_text('Tout l’étal').wait_for(timeout=30000)
        search(pg, 'pomme'); pg.wait_for_timeout(500)
        pg.get_by_role('button', name=re.compile('^Pomme Gala')).first.click()
        pg.get_by_text('Dans le même rayon').wait_for(timeout=15000)
        pg.get_by_role('button', name=re.compile('^Ajouter .* au panier')).click(); pg.wait_for_timeout(500)
        open_cart(pg)
        pg.get_by_role('button', name=re.compile('^Commander')).click()
        pg.get_by_role('heading', name='Votre commande').wait_for(timeout=15000)
        pg.wait_for_timeout(2500)
        fields = pg.evaluate("() => [...document.querySelectorAll('input, textarea')].filter(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && getComputedStyle(e).visibility !== 'hidden' }).map(e => e.getAttribute('aria-label') || e.placeholder)")
        print('   champs visibles :', fields)
        boxes = len(fields)
        tag = 'accordée' if granted else 'refusée'
        if granted:
            check(f'sans adresse, position {tag} : aucun champ à remplir', boxes == 0, f'{boxes} champs')
            check(f'sans adresse, position {tag} : « Position enregistrée »', pg.get_by_text(re.compile('Position enregistrée')).count() >= 1)
        else:
            check(f'sans adresse, position {tag} : un seul champ facultatif (repère)', boxes == 1 and pg.get_by_label('Quartier ou repère, facultatif').count() == 1, f'{boxes} champs')
            check(f'sans adresse, position {tag} : le livreur appellera', pg.get_by_text(re.compile('le livreur vous appellera')).count() >= 1)
            pg.get_by_label('Quartier ou repère, facultatif').fill('Derrière la pharmacie Mame Diarra')
        check(f'sans adresse, position {tag} : livreurs moto, forfait Sénégal', pg.get_by_text(re.compile('livreurs \\(moto\\)')).count() >= 1)
        check(f'sans adresse, position {tag} : numéro de l’inscription rempli', pg.get_by_text('+221 77 555 44 33').count() >= 1)
        pg.screenshot(path=shot, full_page=True)
        pg.get_by_role('button', name=re.compile('^Payer et confirmer')).click()
        pg.wait_for_timeout(2500)
        check(f'sans adresse, position {tag} : commande passée', pg.get_by_role('button', name='Suivre ma commande').count() == 1)
        order = pg.evaluate("""() => { const k = Object.keys(localStorage).find(k => k.startsWith('primeur:data:v1:')); const o = JSON.parse(localStorage.getItem(k)).orders[0];
          return { country: o.country, phone: o.phone, located: !!o.location, note: o.note, recipient: o.recipient } }""")
        if granted:
            check('commande : pays SN, numéro, position pour le livreur', order['country'] == 'SN' and order['phone'] == '+221 77 555 44 33' and order['located'], str(order))
        else:
            check('commande : repère transmis au livreur, sans position', not order['located'] and 'Repère : Derrière la pharmacie' in order['note'], str(order))
        cx.close()

    # ─────────── Panier en € et en F CFA (capture de Baba, 06/12) : le bouton ne reste jamais muet
    cx = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='fr-FR', timezone_id='Africa/Dakar',
                             geolocation={'latitude': 14.6928, 'longitude': -17.4467}, permissions=['geolocation'])
    pg = cx.new_page()
    pg.goto('http://127.0.0.1:8899/')
    pg.get_by_role('button', name='Créer mon compte').first.click(timeout=30000)
    pg.get_by_role('radio', name=re.compile('^Particulier')).click()
    pg.get_by_label('Votre nom').fill('Test Deux Devises')
    pg.get_by_label('Numéro de téléphone').fill('+221 77 555 44 22')
    pg.get_by_role('button', name='Choisir votre pays').click()
    pg.get_by_label('Rechercher un pays').fill('Sénégal'); pg.wait_for_timeout(300)
    pg.get_by_role('radio', name=re.compile('^Sénégal')).first.click()
    pg.get_by_role('button', name='Continuer').click()
    pg.get_by_role('radio', name=re.compile('^Numéro de téléphone')).click()
    pg.get_by_role('button', name='Continuer').click()
    pg.get_by_role('button', name=re.compile('^Entrer dans l')).click()
    pg.get_by_text('Tout l’étal').wait_for(timeout=30000)
    search(pg, 'pomme'); pg.wait_for_timeout(700)
    pg.get_by_role('button', name=re.compile('^Ajouter .* au panier')).first.click(); pg.wait_for_timeout(1300)
    # Le sachet de baobab, au prix du Sénégal (F CFA), depuis sa fiche.
    search(pg, 'baobab'); pg.wait_for_timeout(700)
    pg.get_by_role('button', name=re.compile('^Poudre de Baobab')).first.click()
    pg.get_by_text('Choisissez votre format').wait_for(timeout=15000)
    pg.get_by_role('radio', name=re.compile('^Sachet')).first.click(); pg.wait_for_timeout(400)
    pg.get_by_role('button', name=re.compile('^Ajouter .* au panier')).click(); pg.wait_for_timeout(1300)
    pg.get_by_role('button', name='Retour').first.click(); pg.wait_for_timeout(800)
    open_cart(pg); pg.wait_for_timeout(800)
    print('   panier :', pg.evaluate("() => { const k = Object.keys(localStorage).find(k => k.startsWith('primeur:data:v1:')); return JSON.parse(localStorage.getItem(k)).cart }"))
    pg.screenshot(path='/tmp/shot-deux-devises-panier.png')
    pg.get_by_role('button', name=re.compile('^Commander')).click()
    pg.get_by_role('heading', name='Votre commande').wait_for(timeout=15000); pg.wait_for_timeout(2000)
    check('deux devises : « Que commandez-vous maintenant ? »', pg.get_by_text('Que commandez-vous maintenant ?').count() == 1)
    check('deux devises : un choix par devise', pg.get_by_role('radio', name=re.compile('^Les produits en F CFA')).count() == 1 and pg.get_by_role('radio', name=re.compile('^Les produits en €')).count() == 1)
    btn = pg.get_by_role('button', name=re.compile('^(Payer et confirmer|Envoyer la commande)'))
    check('deux devises : le bouton dit ce qu’il fait (payer, ou envoyer si le transport reste à confirmer)', btn.count() == 1, btn.inner_text() if btn.count() else '')
    pg.screenshot(path='/tmp/shot-deux-devises.png')
    pg.get_by_role('radio', name=re.compile('^Les produits en F CFA')).click(); pg.wait_for_timeout(500)
    pg.get_by_role('button', name=re.compile('^(Payer et confirmer|Envoyer la commande)')).click(); pg.wait_for_timeout(2500)
    check('deux devises : le bouton fait quelque chose (commande passée)', pg.get_by_role('button', name='Suivre ma commande').count() == 1)
    state = pg.evaluate("""() => { const k = Object.keys(localStorage).find(k => k.startsWith('primeur:data:v1:')); const d = JSON.parse(localStorage.getItem(k));
      return { order: d.orders[0].lines.map(l => l.id), currency: d.orders[0].currency, cart: Object.keys(d.cart) } }""")
    check('deux devises : la commande ne contient que la devise choisie, le reste attend au panier',
          state['currency'] == 'XOF' and all('pomme' not in i for i in state['order']) and any('pomme' in i for i in state['cart']), str(state))
    cx.close()

    sn_checkout(True, '/tmp/shot-sn-sans-adresse.png')
    sn_checkout(False, '/tmp/shot-sn-position-refusee.png')
    browser.close()

httpd.shutdown()
fails = [r for r in RESULTS if not r[1]]
print('\n%d checks, %d failed' % (len(RESULTS), len(fails)))
sys.exit(1 if fails else 0)
