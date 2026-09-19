import 'package:flutter/material.dart';
import '../theme.dart';

class RecipeResultScreen extends StatefulWidget {
  final Function(int) onNavigateTab;
  const RecipeResultScreen({Key? key, required this.onNavigateTab}) : super(key: key);

  @override
  State<RecipeResultScreen> createState() => _RecipeResultScreenState();
}

class _RecipeResultScreenState extends State<RecipeResultScreen> {
  bool isSaved = false;

  final List<Map<String, dynamic>> ingredients = [
    {'name': '500g Chicken Breast (sliced)', 'emoji': '🍗', 'available': true},
    {'name': '1 cup Cherry Tomatoes (halved)', 'emoji': '🍅', 'available': true},
    {'name': '4 cloves Garlic (minced)', 'emoji': '🧄', 'available': true},
    {'name': '1/2 cup Mozzarella & Parmesan Cheese', 'emoji': '🧀', 'available': true},
    {'name': 'Fresh Basil leaves & Heavy Cream', 'emoji': '🌿', 'available': true},
    {'name': '2 tbsp Olive Oil', 'emoji': '🫒', 'available': false},
  ];

  final List<Map<String, String>> steps = [
    {
      'num': '1',
      'title': 'Sear the Chicken',
      'desc': 'Season chicken slices with salt & pepper. Heat olive oil in a skillet over medium-high heat and sear for 6 mins until golden brown.',
      'time': '6 mins'
    },
    {
      'num': '2',
      'title': 'Saute Garlic & Tomatoes',
      'desc': 'Add minced garlic and cherry tomatoes to the pan. Cook for 3 mins until tomatoes burst and release flavorful juices.',
      'time': '3 mins'
    },
    {
      'num': '3',
      'title': 'Simmer Creamy Sauce',
      'desc': 'Pour in heavy cream, add fresh basil, and stir in parmesan cheese. Simmer for 4 mins until cream sauce thickens beautifully.',
      'time': '4 mins'
    },
    {
      'num': '4',
      'title': 'Combine & Serve',
      'desc': 'Return chicken cutlets to skillet, coat generously with Tuscan garlic sauce, top with melted mozzarella, and serve hot!',
      'time': '2 mins'
    },
  ];

  @override
  Widget build(BuildContext context) {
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
                  Text('Smart Match 100%', style: TextStyle(fontSize: 11, color: AppColors.primary, fontWeight: FontWeight.w600)),
                ],
              ),
              IconButton(
                icon: Icon(
                  isSaved ? Icons.bookmark : Icons.bookmark_border,
                  color: isSaved ? AppColors.primary : AppColors.textPrimary,
                ),
                onPressed: () {
                  setState(() => isSaved = !isSaved);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(isSaved ? 'Recipe saved to Cookbook!' : 'Removed from Cookbook'),
                      backgroundColor: AppColors.surface,
                      duration: const Duration(seconds: 2),
                    ),
                  );
                },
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
              image: const DecorationImage(
                image: NetworkImage('https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80'),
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
                  const Text(
                    'Creamy Garlic Butter Tuscan Chicken',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      _badgeChip('⏱️ 20 mins'),
                      _badgeChip('🔥 420 kcal'),
                      _badgeChip('👨‍🍳 Medium'),
                      _badgeChip('★ 4.9 (1.8k)'),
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
              onPressed: () {
                setState(() => isSaved = true);
                widget.onNavigateTab(3); // Navigate to Saved Recipes tab
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
              icon: const Icon(Icons.bookmark_add, color: Colors.white),
              label: const Text('Bookmark & Save Recipe', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Colors.white)),
            ),
          ),

          const SizedBox(height: 28),

          // Ingredients Checklist Section
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              Text('Ingredients Needed (6 items)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.textPrimary)),
              Text('5 In Fridge', style: TextStyle(color: AppColors.secondary, fontSize: 12, fontWeight: FontWeight.bold)),
            ],
          ),
          const SizedBox(height: 12),
          ListView.builder(
            physics: const NeverScrollableScrollPhysics(),
            shrinkWrap: true,
            itemCount: ingredients.length,
            itemBuilder: (context, index) {
              final item = ingredients[index];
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
                    Text(item['emoji'], style: const TextStyle(fontSize: 16)),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        item['name'],
                        style: TextStyle(
                          color: item['available'] ? AppColors.textPrimary : AppColors.textMuted,
                          fontWeight: item['available'] ? FontWeight.w600 : FontWeight.w400,
                          fontSize: 13,
                        ),
                      ),
                    ),
                    Icon(
                      item['available'] ? Icons.check_circle : Icons.radio_button_unchecked,
                      color: item['available'] ? AppColors.secondary : AppColors.textMuted,
                      size: 20,
                    ),
                  ],
                ),
              );
            },
          ),

          const SizedBox(height: 28),

          // Step-by-Step Cooking Guide
          const Text('Step-by-Step Instructions (4 Steps)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.textPrimary)),
          const SizedBox(height: 12),
          ListView.builder(
            physics: const NeverScrollableScrollPhysics(),
            shrinkWrap: true,
            itemCount: steps.length,
            itemBuilder: (context, index) {
              final step = steps[index];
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
                        child: Text(step['num']!, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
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
                              Text(step['title']!, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: AppColors.textPrimary)),
                              Text(step['time']!, style: const TextStyle(fontSize: 11, color: AppColors.primaryLight, fontWeight: FontWeight.w600)),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(step['desc']!, style: const TextStyle(fontSize: 13, color: AppColors.textMuted, height: 1.4)),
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
              onPressed: () {},
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(26)),
              ),
              icon: const Icon(Icons.play_arrow_rounded, color: Colors.white),
              label: const Text('▶ Start Cooking Mode (Step 1 of 4)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Colors.white)),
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
