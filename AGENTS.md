# Smeta interface conventions

When a long press reveals a contextual delete control, tapping outside the selected item dismisses the control without deleting anything. Keep this behavior when adding similar controls elsewhere in the app.

- Любые анимации перемещения и перетаскивания должны оставаться в области содержимого. Нижнее меню должно сохранять положение, размеры и оформление на протяжении всей анимации.
- Для новых кнопок удаления переиспользуй .section-delete-cross из редактора сметы: круглый крестик в цвете темы со светлой обводкой, поверх элемента в правом верхнем углу. Его появление не меняет размеры и расположение содержимого.
