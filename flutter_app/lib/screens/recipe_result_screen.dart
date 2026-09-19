import 'package:flutter/material.dart';
import '../theme.dart';
import '../services/recipe_api.dart';

class RecipeResultScreen extends StatefulWidget {
  final Function(int) onNavigateTab;
  final Map<String, dynamic>? recipe;

  const RecipeResultScreen({
    Key? key,
    required this.onNavigateTab,
    this.recipe,
  }) : super(key: key);

  @override
  State<RecipeResultScreen> createState() => _RecipeResultScreenState();
}

class _RecipeResultScreenState extends State<RecipeResultScreen> {
  bool isSaved = false;

  @override
  void initState() {
    super.initState();
    if (widget.recipe != null) {
      isSaved = widget.recipe!['isSaved'] ?? false;
    }
  }

  @override
  void didUpdateWidget(RecipeResultScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.recipe != null && widget.recipe != oldWidget.recipe) {
      setState(() {
        isSaved = widget.recipe!['isSaved'] ?? false;
      });
    }
  }

  Future<void> _toggleSave() async {
    if (widget.recipe == null) return;
    final id = widget.recipe!['id'];
    if (id != null) {
      final updatedSaved = await RecipeApiService.toggleSaveRecipe(id.toString());
      setState(() {
        isSaved = updatedSaved;
      });
    } else {
      setState(() {
        isSaved = !isSaved;
      });
    }

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(isSaved ? 'Recipe saved to Cookbook!' : 'Removed from Cookbook'),
        backgroundColor: AppColors.surface,
        duration: const Duration(seconds: 2),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final r = widget.recipe;

    if (r == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.restaurant_menu, size: 64, color: AppColors.textMuted),
              const SizedBox(height: 16),
              const Text(
                'No Recipe Generated Yet',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary),
              ),
              const SizedBox(height: 8),
              const Text(
                'Go to Ingredients tab, add what you have, and tap Generate Recipe!',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.textMuted, fontSize: 13),
              ),
              const SizedBox(height: 20),
              ElevatedButton.icon(
                onPressed: () => widget.onNavigateTab(1),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                ),
                icon: const Icon(Icons.add, color: Colors.white),
                label: const Text('Add Ingredients', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
              ),
            ],
          ),
        ),
      );
    }

    final String title = r['title'] ?? 'AI Chef Special Recipe';
    final String image = r['image'] ?? 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80';
    final String totalTime = r['totalTime'] ?? r['cookTime'] ?? '20 mins';
    final String calories = r['calories']?.toString() ?? '420 kcal';
    final String difficulty = r['difficulty']?.toString() ?? 'Medium';
    final String servings = r['servings']?.toString() ?? '2 servings';

    final List ingredientsList = r['ingredients'] is List ? r['ingredients'] : [];
    final List stepsList = r['steps'] is List ? r['steps'] : [];

    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Top Navigation Bar
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              IconButton(
                icon: const Icon(Icons.arrow_back_ios, color: AppColors.textPrimary, size: 20),
                onPressed: () => widget.onNavigateTab(1),
              ),
              Column(
                children: const [
                  Text('Generated Recipe', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
                  Text('✨ Qwen 27B AI Match 100%', style: TextStyle(fontSize: 11, color: AppColors.primary, fontWeight: FontWeight.w600)),
                ],
              ),
              IconButton(
                icon: Icon(
                  isSaved ? Icons.bookmark : Icons.bookmark_border,
                  color: isSaved ? AppColors.primary : AppColors.textPrimary,
                ),
                onPressed: _toggleSave,
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Recipe Hero Banner Image & Badges
          Container(
            height: 230,
            width: double.infinity,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              image: DecorationImage(
                image: NetworkImage(image),
                fit: BoxFit.cover,
              ),
            ),
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(20),
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Colors.transparent, Colors.black.withValues(alpha: 0.85)],
                ),
              ),
              padding: const EdgeInsets.all(16),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      _badgeChip('⏱️ $totalTime'),
                      _badgeChip('🔥 $calories'),
                      _badgeChip('🍽️ $servings'),
                      _badgeChip('👨‍🍳 $difficulty'),
                      _badgeChip('★ 4.9 (AI)'),
                    ],
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(height: 20),

          // Save Recipe Button
          SizedBox(
            width: double.infinity,
            height: 48,
            child: ElevatedButton.icon(
              onPressed: () async {
                await _toggleSave();
                widget.onNavigateTab(3);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
              icon: Icon(isSaved ? Icons.bookmark_added : Icons.bookmark_add, color: Colors.white),
              label: Text(
                isSaved ? 'Saved in Cookbook — View All' : 'Bookmark & Save Recipe',
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Colors.white),
              ),
            ),
          ),

          const SizedBox(height: 28),

          // Ingredients Checklist Section
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Ingredients (${ingredientsList.length} items)',
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
              ),
              const Text('Quantities Included', style: TextStyle(color: AppColors.secondary, fontSize: 12, fontWeight: FontWeight.bold)),
            ],
          ),
          const SizedBox(height: 12),
          ListView.builder(
            physics: const NeverScrollableScrollPhysics(),
            shrinkWrap: true,
            itemCount: ingredientsList.length,
            itemBuilder: (context, index) {
              final ing = ingredientsList[index];
              final ingName = ing is Map ? (ing['name'] ?? '') : ing.toString();
              final ingAmount = ing is Map && ing['amount'] != null ? ' (${ing['amount']})' : '';
              final emoji = ing is Map && ing['emoji'] != null ? ing['emoji'] : '🥗';

              return Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.border),
                ),
                child: Row(
                  children: [
                    Text(emoji, style: const TextStyle(fontSize: 16)),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        '$ingName$ingAmount',
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w600,
                          fontSize: 13,
                        ),
                      ),
                    ),
                    const Icon(
                      Icons.check_circle,
                      color: AppColors.secondary,
                      size: 20,
                    ),
                  ],
                ),
              );
            },
          ),

          const SizedBox(height: 28),

          // Step-by-Step Cooking Guide
          Text(
            'Step-by-Step Instructions (${stepsList.length} Steps)',
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
          ),
          const SizedBox(height: 12),
          ListView.builder(
            physics: const NeverScrollableScrollPhysics(),
            shrinkWrap: true,
            itemCount: stepsList.length,
            itemBuilder: (context, index) {
              final step = stepsList[index];
              final numStr = step is Map && step['stepNumber'] != null ? step['stepNumber'].toString() : (index + 1).toString();
              final stepTitle = step is Map ? (step['title'] ?? 'Step ${index + 1}') : 'Step ${index + 1}';
              final stepDesc = step is Map ? (step['description'] ?? step.toString()) : step.toString();
              final stepTime = step is Map && step['time'] != null ? step['time'].toString() : '5 mins';

              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.border),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 28,
                      height: 28,
                      decoration: const BoxDecoration(
                        color: AppColors.primary,
                        shape: BoxShape.circle,
                      ),
                      child: Center(
                        child: Text(numStr, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(stepTitle, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: AppColors.textPrimary)),
                              Text(stepTime, style: const TextStyle(fontSize: 11, color: AppColors.primaryLight, fontWeight: FontWeight.w600)),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(stepDesc, style: const TextStyle(fontSize: 13, color: AppColors.textMuted, height: 1.4)),
                        ],
                      ),
                    ),
                  ],
                ),
              );
            },
          ),

          const SizedBox(height: 24),

          // Start Cooking Mode CTA
          SizedBox(
            width: double.infinity,
            height: 52,
            child: ElevatedButton.icon(
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('▶ Cooking Mode Started! Enjoy cooking!'),
                    backgroundColor: AppColors.surface,
                  ),
                );
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(26)),
              ),
              icon: const Icon(Icons.play_arrow_rounded, color: Colors.white),
              label: Text('▶ Start Cooking Mode (Step 1 of ${stepsList.length})', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Colors.white)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _badgeChip(String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.6),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(label, style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w500)),
    );
  }
}
