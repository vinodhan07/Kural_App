import 'package:flutter/material.dart';
import '../theme.dart';

class SavedRecipesScreen extends StatefulWidget {
  final Function(int) onNavigateTab;
  const SavedRecipesScreen({Key? key, required this.onNavigateTab}) : super(key: key);

  @override
  State<SavedRecipesScreen> createState() => _SavedRecipesScreenState();
}

class _SavedRecipesScreenState extends State<SavedRecipesScreen> {
  int selectedFilterIndex = 0;

  final List<String> filters = ['All Saved (12)', '⏱️ Quick Dinner', '🥑 High Protein', '🍝 Italian', '🥗 Keto'];

  final List<Map<String, String>> savedGrid = [
    {
      'title': 'Creamy Tuscan Garlic Chicken',
      'time': '20 mins',
      'rating': '4.9 ★',
      'calories': '420 kcal',
      'tag': 'Saved',
      'image': 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=500&q=80',
    },
    {
      'title': 'Spicy Honey Glazed Salmon',
      'time': '15 mins',
      'rating': '4.8 ★',
      'calories': '380 kcal',
      'tag': 'Favorite',
      'image': 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=500&q=80',
    },
    {
      'title': 'Avocado Pesto Pasta',
      'time': '12 mins',
      'rating': '4.7 ★',
      'calories': '450 kcal',
      'tag': 'Saved',
      'image': 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=500&q=80',
    },
    {
      'title': 'Smoky Beef Tacos',
      'time': '25 mins',
      'rating': '4.9 ★',
      'calories': '520 kcal',
      'tag': 'Saved',
      'image': 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=500&q=80',
    },
    {
      'title': 'Mediterranean Quinoa Bowl',
      'time': '10 mins',
      'rating': '4.6 ★',
      'calories': '310 kcal',
      'tag': 'Saved',
      'image': 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=500&q=80',
    },
    {
      'title': 'Japanese Tonkotsu Ramen',
      'time': '30 mins',
      'rating': '4.9 ★',
      'calories': '610 kcal',
      'tag': 'Favorite',
      'image': 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=500&q=80',
    },
  ];

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Header
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: const [
                      Text('Saved Recipes', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: AppColors.textPrimary)),
                      SizedBox(height: 2),
                      Text('12 recipes in your personal cookbook', style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
                    ],
                  ),
                  Row(
                    children: [
                      IconButton(icon: const Icon(Icons.search, color: AppColors.textPrimary), onPressed: () {}),
                      IconButton(icon: const Icon(Icons.grid_view, color: AppColors.primary), onPressed: () {}),
                    ],
                  ),
                ],
              ),

              const SizedBox(height: 16),

              // Category Filter Pills
              SizedBox(
                height: 38,
                child: ListView.builder(
                  scrollDirection: Axis.horizontal,
                  itemCount: filters.length,
                  itemBuilder: (context, index) {
                    final isSelected = selectedFilterIndex == index;
                    return Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: GestureDetector(
                        onTap: () => setState(() => selectedFilterIndex = index),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          decoration: BoxDecoration(
                            color: isSelected ? AppColors.primary : AppColors.surface,
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(color: isSelected ? AppColors.primary : AppColors.border),
                          ),
                          child: Text(
                            filters[index],
                            style: TextStyle(
                              color: isSelected ? Colors.white : AppColors.textPrimary,
                              fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                              fontSize: 12,
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),

              const SizedBox(height: 20),

              // 2-Column Saved Recipes Grid
              GridView.builder(
                physics: const NeverScrollableScrollPhysics(),
                shrinkWrap: true,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  childAspectRatio: 0.72,
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 12,
                ),
                itemCount: savedGrid.length,
                itemBuilder: (context, index) {
                  final item = savedGrid[index];
                  return GestureDetector(
                    onTap: () => widget.onNavigateTab(2), // View Recipe Result
                    child: Container(
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Stack(
                            children: [
                              ClipRRect(
                                borderRadius: const BorderRadius.vertical(top: Radius.circular(16)),
                                child: Image.network(
                                  item['image']!,
                                  height: 115,
                                  width: double.infinity,
                                  fit: BoxFit.cover,
                                ),
                              ),
                              Positioned(
                                top: 8,
                                right: 8,
                                child: Container(
                                  padding: const EdgeInsets.all(6),
                                  decoration: BoxDecoration(
                                    color: Colors.black.withValues(alpha: 0.6),
                                    shape: BoxShape.circle,
                                  ),
                                  child: Icon(
                                    item['tag'] == 'Favorite' ? Icons.favorite : Icons.bookmark,
                                    color: AppColors.primary,
                                    size: 16,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          Padding(
                            padding: const EdgeInsets.all(10),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  item['title']!,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: AppColors.textPrimary),
                                ),
                                const SizedBox(height: 6),
                                Row(
                                  children: [
                                    const Icon(Icons.star, color: Colors.amber, size: 12),
                                    const SizedBox(width: 3),
                                    Text(item['rating']!, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                                    const Spacer(),
                                    Text(item['time']!, style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(item['calories']!, style: const TextStyle(fontSize: 10, color: AppColors.primaryLight)),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ],
          ),
        ),

        // FAB + New Collection
        Positioned(
          bottom: 105,
          right: 20,
          child: FloatingActionButton.extended(
            onPressed: () {},
            backgroundColor: AppColors.primary,
            icon: const Icon(Icons.add, color: Colors.white),
            label: const Text('New Collection', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
          ),
        ),
      ],
    );
  }
}
