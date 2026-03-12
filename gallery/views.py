import base64
from django.core.files.base import ContentFile # Обертка для сохранения файлов
from django.shortcuts import render, redirect
from django.http import HttpResponse
from django.db.models import Q # Импортируем Q-object для сложного поиска
from django.utils import timezone
from django.core.paginator import Paginator # 1. Импорт
from django.contrib import messages # Импорт


from .models import Asset # Импортируем модель, чтобы спрашивать данные
from .forms import AssetForm

# request — это "письмо" от браузера с данными о пользователе
def home(request):
        # 1. Получаем параметры из URL (GET-запроса)
    # Если параметра нет, вернет None (или пустую строку, если мы так настроили)
    search_query = request.GET.get('q', '')
    ordering = request.GET.get('ordering', 'new') # По умолчанию 'new'
    #today_search = request.GET.get('today', '')
    # 2. Базовый запрос: Берем ВСЕ
    assets = Asset.objects.all()
    
    # 3. Применяем поиск (если пользователь что-то ввел)
    if search_query:
        # icontains = Case Insensitive Contains (содержит, без учета регистра)
        # Если бы у нас было поле 'description', мы бы использовали Q:
        # assets = assets.filter(Q(title__icontains=search_query) | Q(description__icontains=search_query))
        assets = assets.filter(title__icontains=search_query)
        # 4. Применяем сортировку
    #if today_search:
     #   assets = assets.filter(created_at__gte=timezone.now() - timezone.timedelta(days=1))
        
    if ordering == 'old':
        assets = assets.order_by('created_at') # От старых к новым
    elif ordering == 'name':
        assets = assets.order_by('title') # По алфавиту
    elif ordering == 'today':
        assets = assets.filter(created_at__gte=timezone.now() - timezone.timedelta(days=1))
    else:
    # По умолчанию (new) - свежие сверху
        assets = assets.order_by('-created_at')
     # --- ПАГИНАЦИЯ (Новый код) ---
# Режем список по 8 штук на страницу (для теста, чтобы быстрее увидеть кнопки)
    paginator = Paginator(assets, 4)
    # Получаем номер страницы из URL (например, ?page=2)
    page_number = request.GET.get('page')
    # Получаем конкретный кусочек данных (объект Page)
    page_obj = paginator.get_page(page_number)
    context_data = {
        'page_title': 'Главная Галерея',
        # 'assets': assets, <-- ЭТУ СТРОКУ УДАЛИТЬ!
        'page_obj': page_obj, # <-- ВМЕСТО НЕЁ ЭТУ
    }
    return render(request, 'gallery/index.html', context_data)

def about(request):
    context_data = {
        'page_title' : 'О проекте',
        'my_name' : 'Карпов В.В.'
    }
    return render(request, 'gallery/about.html' , context_data)

def upload(request):
    if request.method == 'POST':
        # Сценарий: Пользователь нажал "Отправить"
        # ВАЖНО: Передаем request.FILES, иначе файл потеряется!

        form = AssetForm(request.POST, request.FILES)
        if form.is_valid():
            # 1. Создаем объект, но пока НЕ сохраняем в базу (commit=False)
            new_asset = form.save(commit=False)
            # 2. Обрабатываем картинку из скрытого поля
            image_data = request.POST.get('image_data') # Получаем строку Base64
            if image_data:
                # Формат строки: "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
                # Нам нужно отрезать заголовок "data:image/jpeg;base64,"
                format, imgstr = image_data.split(';base64,')
                ext = format.split('/')[-1] # получаем "jpeg"
                # Декодируем текст в байты
                data = base64.b64decode(imgstr)
                # Создаем имя файла (берем имя модели + .jpg)
                file_name = f"{new_asset.title}_thumb.{ext}"
                # Сохраняем байты в поле image
                # ContentFile превращает байты в объект, который понимает Django FileField
                new_asset.image.save(file_name, ContentFile(data), save=False)
                # 3. Финальное сохранение в БД
            new_asset.save()
            messages.success(request, f'Модель "{new_asset.title}" успешно загружена!')
            
            return redirect('home')
    else:
        # Сценарий: Пользователь просто зашел на страницу (GET)
        form = AssetForm() # Создаем пустую форму
        # Отдаем шаблон, передавая туда форму (заполненную ошибками или пустую)
    return render(request, 'gallery/upload.html', {'form': form})
    
    #context_data = {
      #  'page_title' : 'Загрузка'
   # }
   # return render(request, 'gallery/upload.html', context_data)