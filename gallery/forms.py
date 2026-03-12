import os
from django import forms
from .models import Asset
from django.core.exceptions import ValidationError

class AssetForm(forms.ModelForm):
    class Meta:
        model = Asset
        # Указываем, какие поля дать заполнить пользователю.
        # created_at мы не включаем, так как оно заполняется само.
        fields = ['title', 'file']
        # Небольшая косметика для HTML (добавляем CSS классы)
        widgets = {
        'title': forms.TextInput(attrs={'class': 'form-control', 'placeholder':
        'Название модели'}),
        }
    
    def clean_file(self):
        file = self.cleaned_data['file']
        
        ext = os.path.splitext(file.name)[1].lower()
        
        valid_extensions = ['.glb', '.gltf']
        
        if ext not in valid_extensions:
             # Выбрасываем ошибку, которая покажется пользователю над полем
            raise ValidationError('Неподдерживаемый формат. Пожалуйста, загрузите .glb или .gltf')
        return file