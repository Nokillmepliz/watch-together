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
            # No shared demo/sample events; only real events in this temporary database.
            expect(a.locator('#notification-count')).to_be_hidden()
            expect(f.locator('#notification-count')).to_be_hidden()
            a.get_by_role('button',name='Подробнее').click()
            a.locator('#comment-text').fill('Секретный сюжет')
            a.locator('#comment-spoiler').check()
            a.get_by_role('button',name='Отправить').click()
            expect(a.locator('.comment')).to_have_count(1)
            expect(a.locator('#notification-count')).to_be_hidden()
            f.reload()
            expect(f.locator('#notification-count')).to_have_text('1')
            f.locator('#notification-bell').click()
            expect(f.locator('#notification-popup')).to_be_visible()
            expect(f.locator('#notification-popup')).not_to_contain_text('Секретный сюжет')
            f.locator('.notification-item.comment').click()
            expect(f.locator('article[data-comment-id]')).to_be_focused()
            expect(f.locator('.comment details')).not_to_have_attribute('open','')
            expect(f.locator('#notification-count')).to_be_hidden()
            f.reload()
            expect(f.locator('#notification-count')).to_be_hidden()
            f.get_by_role('button',name='Пожелания').click()
            f.locator('#wish-text').fill('Уточняемое название')
            f.get_by_role('button',name='Добавить',exact=False).click()
            expect(f.locator('#wish-list')).to_contain_text('Уточняемое название')
            wish_id=f.locator('.wish-item').get_attribute('data-wish-id')
            question=a.request.post(url+'api/action',data={'type':'wish-clarify','id':wish_id,'text':'Это Фильтр?','candidate':'Фильтр'},headers={'Origin':url.rstrip('/')})
            assert question.ok
            f.reload()
            expect(f.locator('#notification-count')).to_have_text('1')
            f.locator('#notification-bell').click()
            expect(f.locator('.notification-item.wish')).to_contain_text('Нужно уточнение')
            f.locator('.notification-item.wish').click()
            expect(f.locator('.wish-reply-form textarea')).to_be_focused()
            expect(f.locator('#notification-count')).to_have_text('1')
            f.locator('.wish-reply-form textarea').fill('Да')
            f.get_by_role('button',name='Ответить',exact=True).click()
            expect(f.locator('.wish-item')).to_contain_text('Ответ получен')
            expect(f.locator('#notification-count')).to_be_hidden()
            f.reload()
            expect(f.locator('#notification-count')).to_be_hidden()
            f.get_by_role('button',name='Обратная связь',exact=True).click()
            expect(f.locator('#wish-list')).not_to_contain_text('Уточняемое название')
            f.locator('#wish-text').fill('Не работает кнопка трейлера')
            f.locator('#wish-form button[type=submit]').click()
            expect(f.locator('#wish-list')).to_contain_text('Не работает кнопка трейлера')
            feedback_id=f.locator('.wish-item').get_attribute('data-wish-id')
            f.get_by_role('button',name='Фильмы и сериалы',exact=True).click()
            expect(f.locator('#wish-list')).not_to_contain_text('Не работает кнопка трейлера')
            expect(f.locator('#wish-list')).to_contain_text('Уточняемое название')
            question=a.request.post(url+'api/action',data={'type':'wish-clarify','id':feedback_id,'text':'На какой карточке?'},headers={'Origin':url.rstrip('/')})
            assert question.ok
            a.reload()
            expect(a.locator('#notification-count')).to_be_hidden()
            f.reload()
            expect(f.locator('#notification-count')).to_have_text('1')
            f.locator('#notification-bell').click()
            f.locator('.notification-item.wish').click()
            expect(f.locator('.wish-reply-form textarea')).to_be_focused()
            expect(f.locator('#wish-list')).to_contain_text('Не работает кнопка трейлера')
            f.locator('.wish-reply-form textarea').fill('Фильтр')
            f.get_by_role('button',name='Ответить',exact=True).click()
            expect(f.locator('#notification-count')).to_be_hidden()
            f.set_viewport_size({'width':3840,'height':2160})
            f.get_by_role('button',name='Фильмы и сериалы',exact=True).click()
            footer=f.locator('body > footer').bounding_box()
            assert abs(footer['y']+footer['height']-2160)<=2,footer
            f.get_by_role('button',name='Фильмотека',exact=True).click()
            f.locator('#search').fill('несуществующийфильм123')
            footer=f.locator('body > footer').bounding_box()
            assert abs(footer['y']+footer['height']-2160)<=2,footer
            assert not errors,errors
            b.close()
            print('Notification navigation, spoiler privacy, durable read and clarification response passed.')
    finally:
        proc.terminate();proc.wait(timeout=10)
