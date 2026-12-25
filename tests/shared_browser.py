from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import tempfile,subprocess,os,socket,time,urllib.request
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    env={**os.environ,'WATCH_DB':str(Path(tmp)/'test.sqlite')}
    for name,pw in [('alex','synthetic-password-one'),('friend','synthetic-password-two')]:
        subprocess.run(['node','server.js','add-user',name,name,'--admin'] if name=='alex' else ['node','server.js','add-user',name,name],cwd=root,env={**env,'WATCH_USER_PASSWORD':pw},check=True,stdout=subprocess.DEVNULL)
    with socket.socket() as s:
        s.bind(('127.0.0.1',0));port=s.getsockname()[1]
    url=f'http://127.0.0.1:{port}/'
    proc=subprocess.Popen(['node','server.js'],cwd=root,env={**env,'PORT':str(port)},stdout=subprocess.DEVNULL)
    try:
        for i in range(50):
            try:
                urllib.request.urlopen(url+'api/session',timeout=1);break
            except OSError:time.sleep(.1)
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
            a=b.new_context().new_page();f=b.new_context().new_page()
            errors=[]
            for page,user,pw in [(a,'alex','synthetic-password-one'),(f,'friend','synthetic-password-two')]:
                page.on('pageerror',lambda e: errors.append(str(e)))
                page.goto(url)
                expect(page.get_by_role('button',name='Войти')).to_be_visible()
                expect(page.locator('.card')).to_have_count(0)
                page.locator('#username').fill(user)
                page.locator('#password').fill(pw)
                page.get_by_role('button',name='Войти').click()
                expect(page.locator('.card').nth(23)).to_be_visible()
                assert page.locator('.card').count() < 50
                expect(page.locator('#desktop-profile-name')).to_have_text(user)
                expect(page.locator('#profile')).not_to_be_visible()
                page.get_by_role('button',name='Подробнее').click()
            a.locator('#my-status').select_option('watched')
            expect(a.locator('#watch-list')).to_contain_text('Просмотрено')
            f.locator('#my-status').select_option('watching')
            expect(f.locator('#watch-list')).to_contain_text('Просмотрено')
            expect(f.locator('#watch-list')).to_contain_text('Смотрю')
            a.locator('#comment-text').fill('Отдельное устройство A')
            a.get_by_role('button',name='Отправить').click()
            expect(a.get_by_text('Отдельное устройство A')).to_be_visible()
            f.reload()
            expect(f.get_by_text('Отдельное устройство A')).to_be_visible()
            expect(f.locator('[data-delete-comment]')).to_have_count(0)
            f.get_by_role('button',name='Пожелания').click()
            f.locator('#wish-text').fill('Общая просьба B')
            f.get_by_role('button',name='Добавить',exact=False).click()
            expect(f.locator('#wish-list')).to_contain_text('Общая просьба B')
            a.get_by_role('button',name='Пожелания').click()
            a.get_by_role('button',name='Обновить',exact=True).click()
            expect(a.locator('#wish-list')).to_contain_text('Общая просьба B')
            a.get_by_role('button',name='Отметить готовым').click()
            f.get_by_role('button',name='Обновить',exact=True).click()
            expect(f.locator('#wish-list')).not_to_contain_text('Общая просьба B')
            f.get_by_role('button',name='Готово',exact=True).click()
            expect(f.locator('#wish-list')).to_contain_text('Общая просьба B')
            a.get_by_role('button',name='Выйти').click()
            expect(a.get_by_role('button',name='Войти')).to_be_visible()
            expect(f.locator('#wish-list')).to_contain_text('Общая просьба B')
            assert not errors,errors
            b.close()
            print('Shared browser: separate sessions, shared comments/wishes, independent statuses, authorization and logout passed.')
    finally:
        proc.terminate();proc.wait(timeout=10)
