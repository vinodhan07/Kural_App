import 'package:flutter/material.dart';
import '../theme.dart';
import '../services/recipe_api.dart';

class IngredientInputScreen extends StatefulWidget {
  final Function(int, [Map<String, dynamic>?]) onNavigateTab;
  const IngredientInputScreen({Key? key, required this.onNavigateTab}) : super(key: key);

  @override
  State<IngredientInputScreen> createState() => _IngredientInputScreenState();
}

class _IngredientInputScreenState extends State<IngredientInputScreen> {
  final TextEditingController _inputController = TextEditingController();
  bool _isLoading = false;

  final List<Map<String, String>> selectedIngredients = [
    {'name': 'Chicken Breast', 'emoji': '🍗'},
    {'name': 'Cherry Tomatoes', 'emoji': '🍅'},
    {'name': 'Garlic', 'emoji': '🧄'},
    {'name': 'Mozzarella Cheese', 'emoji': '🧀'},
    {'name': 'Fresh Basil', 'emoji': '🌿'},
  ];

  final List<Map<String, String>> quickStaples = [
    {'name': 'Potatoes', 'emoji': '🥔'},
    {'name': 'Onions', 'emoji': '🧅'},
    {'name': 'Eggs', 'emoji': '🥚'},
    {'name': 'Avocado', 'emoji': '🥑'},
    {'name': 'Butter', 'emoji': '🧈'},
    {'name': 'Rice', 'emoji': '🍚'},
    {'name': 'Chili', 'emoji': '🌶️'},
    {'name': 'Olive Oil', 'emoji': '🫒'},
  ];

  void _addIngredient(String name, String emoji) {
    if (name.trim().isEmpty) return;
    if (!selectedIngredients.any((e) => e['name']!.toLowerCase() == name.toLowerCase())) {
      setState(() {
        selectedIngredients.add({'name': name.trim(), 'emoji': emoji});
        _inputController.clear();
      });
    }
  }

  void _removeIngredient(int index) {
    setState(() {
      selectedIngredients.removeAt(index);
    });
  }

  Future<void> _handleGenerateRecipe() async {
    if (selectedIngredients.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please add at least 1 ingredient!'),
          backgroundColor: AppColors.surface,
        ),
      );
      return;
    }

    setState(() => _isLoading = true);

    final ingredientNames = selectedIngredients.map((i) => i['name']!).toList();
    final recipe = await RecipeApiService.generateRecipe(ingredientNames);

    setState(() => _isLoading = false);

    if (recipe != null) {
      widget.onNavigateTab(2, recipe);
    } else {
      widget.onNavigateTab(2);
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Row(
            children: [
              IconButton(
                icon: const Icon(Icons.arrow_back_ios, color: AppColors.textPrimary, size: 20),
                onPressed: () => widget.onNavigateTab(0),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: const [
                    Text(
                      "What's in your Fridge?",
                      style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: AppColors.textPrimary),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Add ingredients to generate custom recipes',
                      style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.border),
                ),
                child: const Icon(Icons.center_focus_weak, color: AppColors.primary, size: 22),
              ),
            ],
          ),

          const SizedBox(height: 20),

          // Input Box
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(25),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              children: [
                const SizedBox(width: 12),
                const Icon(Icons.kitchen_outlined, color: AppColors.textMuted),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: _inputController,
                    onSubmitted: (val) => _addIngredient(val, '🥕'),
                    decoration: const InputDecoration(
                      hintText: 'Type an ingredient...',
                      hintStyle: TextStyle(color: AppColors.textMuted, fontSize: 14),
                      border: InputBorder.none,
                    ),
                    style: const TextStyle(color: AppColors.textPrimary),
                  ),
                ),
                ElevatedButton(
                  onPressed: () => _addIngredient(_inputController.text, '🥕'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                    padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                  ),
                  child: const Text('+ Add', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                ),
              ],
            ),
          ),

          const SizedBox(height: 24),

          // Selected Ingredients Tag Chips
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Your Selected Ingredients (${selectedIngredients.length})',
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
              ),
              if (selectedIngredients.isNotEmpty)
                TextButton(
                  onPressed: () => setState(() => selectedIngredients.clear()),
                  child: const Text('Clear All', style: TextStyle(color: AppColors.textMuted, fontSize: 12)),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 10,
            children: List.generate(selectedIngredients.length, (index) {
              final item = selectedIngredients[index];
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: AppColors.primary.withValues(alpha: 0.5)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(item['emoji']!, style: const TextStyle(fontSize: 14)),
                    const SizedBox(width: 6),
                    Text(item['name']!, style: const TextStyle(color: AppColors.textPrimary, fontWeight: FontWeight.w600, fontSize: 13)),
                    const SizedBox(width: 6),
                    GestureDetector(
                      onTap: () => _removeIngredient(index),
                      child: const Icon(Icons.close, size: 16, color: AppColors.textMuted),
                    ),
                  ],
                ),
              );
            }),
          ),

          const SizedBox(height: 28),

          // Quick Pantry Staples Shortcuts
          const Text(
            'Quick Pantry Staples',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
          ),
          const SizedBox(height: 4),
          const Text(
            'Tap to quickly add items from your pantry',
            style: TextStyle(fontSize: 12, color: AppColors.textMuted),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: quickStaples.map((staple) {
              return GestureDetector(
                onTap: () => _addIngredient(staple['name']!, staple['emoji']!),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: AppColors.surface,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(staple['emoji']!, style: const TextStyle(fontSize: 14)),
                      const SizedBox(width: 6),
                      Text(staple['name']!, style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                      const SizedBox(width: 4),
                      const Icon(Icons.add, size: 14, color: AppColors.primary),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),

          const SizedBox(height: 32),

          // Primary Generate Recipe CTA
          SizedBox(
            width: double.infinity,
            height: 56,
            child: ElevatedButton(
              onPressed: _isLoading ? null : _handleGenerateRecipe,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                elevation: 4,
                shadowColor: AppColors.primary.withValues(alpha: 0.4),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
              ),
              child: _isLoading
                  ? Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: const [
                        SizedBox(
                          width: 22,
                          height: 22,
                          child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                        ),
                        SizedBox(width: 12),
                        Text(
                          'Generating with Qwen 27B AI...',
                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: Colors.white),
                        ),
                      ],
                    )
                  : Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.auto_awesome, color: Colors.white),
                        const SizedBox(width: 10),
                        Text(
                          '✨ Generate Smart Recipe (${selectedIngredients.length} ingredients)',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: Colors.white),
                        ),
                      ],
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
